#!/usr/bin/env python3
"""Render the public React portfolio and its optional single-page LaTeX resume."""

import argparse
from datetime import date
import hashlib
from html import escape
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import shutil
from string import Template
import subprocess
import tempfile
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
RESUME_NAME = "Kshitiz-Neupane-Resume"
PUBLIC_ASSETS = (f"assets/{RESUME_NAME}.pdf", "assets/favicon.svg")
SITE_URL = "https://kshitiz-tech.com"


def safe_json(value):
    return json.dumps(value, ensure_ascii=False).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")


def validate_content(data):
    date.fromisoformat(data["updated"])
    for field in ("name", "email", "phone", "location", "github", "linkedin", "bio"):
        if not data["profile"][field]:
            raise ValueError(f"profile.{field} must not be empty")
    if not re.fullmatch(r"[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+", data["profile"]["email"]):
        raise ValueError("profile.email must be a valid email address")
    resumes = data["resumes"]
    if len(resumes) != 5 or len({resume["file"] for resume in resumes}) != 5:
        raise ValueError("Provide five distinct résumé PDFs")
    versions = json.loads((ROOT / "content/resumes.json").read_text())["versions"]
    if {r.get("variant") for r in resumes} != set(versions):
        raise ValueError("The resume menu must reference each configured version once")
    for resume in resumes:
        path = Path(resume["file"])
        if not resume["label"] or not resume["description"] or path.parent != Path("assets") or path.suffix.lower() != ".pdf" or not (ROOT / path).is_file():
            raise ValueError(f"Invalid or missing résumé PDF: {resume['file']}")
    ids = set()
    for project in data["projects"]:
        if not re.fullmatch(r"[a-z][a-z0-9-]*", project["id"]) or project["id"] in ids:
            raise ValueError(f"Invalid or duplicate project id: {project['id']}")
        ids.add(project["id"])
        for field in ("name", "category", "description", "stack"):
            if not project[field]:
                raise ValueError(f"{project['id']}.{field} must not be empty")
        if not isinstance(project["featured"], bool) or not isinstance(project["resume"], bool):
            raise ValueError("Project featured/resume flags must be true or false")
        if project["featured"] and not project["result"]:
            raise ValueError("Featured projects need a result")
        if project["resume"]:
            for field in ("resume_title", "resume_stack", "bullets"):
                if not project[field]:
                    raise ValueError(f"Resume project needs {field}")
    urls = [data["profile"][k] for k in ("github", "linkedin")]
    urls += [p.get("url", "") for p in data["projects"] + data["now"]]
    profiles = data["research"]
    urls += [profiles["publication"]["url"],
             profiles["publication"]["scholar_url"], profiles["lens"]["url"], profiles["lens"]["pr"]]
    for item in [*data["now"], profiles["drift"], profiles["current"]]:
        if item.get("projectId") and item["projectId"] not in ids:
            raise ValueError("Unknown project referenced in research or ongoing work")
    for url in filter(None, urls):
        parts = urlsplit(url)
        if parts.scheme != "https" or not parts.netloc or parts.username or re.search(r"[\s<>]", url):
            raise ValueError(f"Use a complete HTTPS URL: {url}")


def project_assets(data):
    assets = []
    for project in data["projects"]:
        visuals = [{"image": project["image"], "alt": project.get("image_alt"), "caption": project.get("caption")}, *project.get("gallery", [])]
        for visual in visuals:
            asset = visual["image"]
            path = Path(asset)
            if path.parent != Path("assets/projects") or path.suffix not in {".png", ".svg", ".webp"} or not (ROOT / path).is_file():
                raise ValueError(f"Invalid or missing project image: {asset}")
            if not visual.get("alt") or not visual.get("caption"):
                raise ValueError(f"Project image needs alternative text and caption: {asset}")
            assets.append(asset)
    return assets


ROUTES = {"research": "Research", "work": "Projects", "about": "About", "now": "Now"}


def page_paths(data):
    return {
        "top": "",
        **{key: key + "/" for key in ROUTES},
        **{f"project-{p['id']}": f"projects/{p['id']}/" for p in data["projects"]},
    }


def render_views(data):
    """Use the same layout and relative link helpers for every route."""
    if not shutil.which("node") or not (ROOT / "node_modules/esbuild").is_dir():
        raise ValueError("Install Node.js and run npm ci before building the portfolio.")
    projects = data["projects"]
    pos = next(i for i, p in enumerate(projects) if p["id"] == "wmsv")
    following = projects[(pos + 1) % len(projects)]
    study = Template((ROOT / "templates/wmsv.html").read_text()).substitute(
        question=escape(projects[pos]["question"]), author=escape(data["profile"]["name"]),
        next_id=escape(following["id"]), next_name=escape(following["name"]),
    )
    result = subprocess.run(
        ["node", str(ROOT / "scripts/build-web.mjs")], input=json.dumps({"data": data, "study": study}),
        cwd=ROOT, capture_output=True, text=True, check=False,
    )
    if result.returncode:
        raise ValueError("Rendering failed:\n" + result.stderr[-3500:])
    return json.loads(result.stdout)


def metadata(data, key, path):
    profile = data["profile"]
    url = f"{SITE_URL}/{path}"
    name = profile["name"]
    study = data["research"]
    person = {
        "@type": "Person", "@id": f"{SITE_URL}/#person", "name": name, "url": f"{SITE_URL}/",
        "description": profile["intro"], "jobTitle": "Research Assistant",
        "image": f"{SITE_URL}/assets/avatar_sketch_under_1mb.jpg",
        "sameAs": [profile["github"], profile["linkedin"]],
        "affiliation": {"@type": "CollegeOrUniversity", "name": data["education"]["institution"]},
        "knowsAbout": ["Machine learning", "Data science", "Interpretability", "Statistical learning"],
    }
    descriptions = {
        "top": f"{name} studies model reliability, interpretability and measurement error at the University of Southern Mississippi. Explore the research, data and code.",
        "work": "Machine learning, statistics, data science and software projects, including ShiftGuard and Formula 1 race prediction.",
        "research": f"Research by {name} on distribution shift, logistic regression sensitivity, token attribution and email networks.",
        "now": "Current research on feedback in math reasoning, measurement error and crop monitoring from drone imagery.",
        "about": profile["bio"][0] + " Research experience, education and technical skills.",
    }
    title = f"{ROUTES.get(key)} | {name}" if key in ROUTES else f"{name} | Machine Learning & Data Science"
    image, alt = person["image"], "Pencil sketch portrait of " + name
    page = {"@type": "WebPage", "url": url, "author": {"@id": person["@id"]}}
    if key == "top":
        page["@type"] = "WebSite"
    elif key == "research":
        paper = study["publication"]
        page.update({
            "@type": "CollectionPage",
            "hasPart": [
                {"@type": "ScholarlyArticle", "name": paper["title"] + " — " + paper["subtitle"],
                 "url": paper["url"], "creativeWorkStatus": "Preprint", "datePublished": "2026"},
                {"@type": "CreativeWork", "name": study["lens"]["title"], "url": study["lens"]["url"]},
                *[{"@type": "CreativeWork", "name": study[k]["title"],
                   "url": f"{SITE_URL}/projects/{study[k]['projectId']}/"} for k in ("current", "drift")],
            ],
        })
    elif key == "about":
        page.update({"@type": "ProfilePage", "mainEntity": {"@id": person["@id"]}})
    elif key.startswith("project-"):
        project = next(p for p in data["projects"] if p["id"] == key[8:])
        title = f"{project['name']} | {name}"
        descriptions[key] = project["description"]
        if not project["image"].endswith(".svg"):
            image, alt = f"{SITE_URL}/{project['image']}", project["image_alt"]
        page.update({"@type": "CreativeWork", "image": image})
        if project.get("url"):
            page["sameAs"] = project["url"]
    page.update({"name": title, "description": descriptions[key]})
    graph = {"@context": "https://schema.org", "@graph": [page, person]}
    return dict(title=title, description=descriptions[key], canonical=url, name=name, image=image,
                image_alt=alt, card="summary" if image == person["image"] else "summary_large_image",
                og_type="article" if key.startswith("project-") else "website"), graph


def versioned(path):
    digest = hashlib.sha256((ROOT / path).read_bytes()).hexdigest()[:12]
    return f"{path}?v={digest}"


def render_site(data, key="top", views=None):
    paths = page_paths(data)
    if views is None:
        views = render_views(data)
    path = paths[key]
    values, graph = metadata(data, key, path)
    legacy = ""
    if key == "top":
        redirects = {k.replace("project-", "project/", 1): v for k, v in paths.items() if v}
        legacy = Template((ROOT / "templates/index.html").read_text()).substitute(legacy_routes=safe_json(redirects))
    return Template((ROOT / "templates/static.html").read_text()).substitute(
        **{k: escape(v, quote=True) for k, v in values.items()}, structured_data=safe_json(graph),
        legacy=legacy, content=views[key], prefix="../" * path.count("/"),
        stylesheet=versioned("styles.css"), script=versioned("src/behavior.js").replace("src/", "assets/"),
    )


def tex(value):
    mapping = {"\\": r"\textbackslash{}", "&": r"\&", "%": r"\%", "$": r"\$", "#": r"\#", "_": r"\_", "{": r"\{", "}": r"\}", "~": r"\textasciitilde{}", "^": r"\textasciicircum{}", "—": "---", "–": "--", "’": "'"}
    return "".join(mapping.get(c, c) for c in value)


def tex_bullets(items):
    return "\\begin{bullets}\n" + "\n".join("\\item " + tex(item) for item in items) + "\n\\end{bullets}\n"


def render_resume(data, variant="general"):
    content = json.loads((ROOT / "content/resumes.json").read_text())
    spec = content["versions"][variant]
    fields = {k: tex(v) for k, v in data["profile"].items() if isinstance(v, str)}
    fields.update({k: tex(v) for k, v in data["education"].items()})
    fields.update(size=spec["size"], leading=spec["leading"])
    fields["variant"] = tex(next(item["label"] for item in data["resumes"] if item["variant"] == variant))
    projects = {item["id"]: item for item in data["projects"]}
    sections = []
    for heading, keys in spec["sections"].items():
        entries = []
        for selector in keys:
            key, _, limit = selector.partition(":")
            item = content["items"][key]
            info = item.copy()
            if "experience" in item:
                entry = data["experience"][item["experience"]]
                info.update(title=entry["role"], date=entry["dates"], bullets=entry["bullets"])
                if len(entry["organization"]) < 40:
                    info["detail"] = entry["organization"]
                else:
                    info.update(detail="", organization=entry["organization"])
            if "project" in item:
                project = projects[item["project"]]
                if variant == "general" and key in {"shiftguard", "wmsv", "f1"} and not project["resume"]:
                    continue
                info.setdefault("link", project.get("url"))
            bullets = [*info["bullets"], *item.get("extra", [])]
            if limit:
                bullets = bullets[:int(limit)]
            right = tex(info.get("date", ""))
            if info.get("link"):
                if not re.fullmatch(r"https://[A-Za-z0-9./_#-]+", info["link"]):
                    raise ValueError("Invalid link in a public resume")
                label = tex(info.get("label", "GitHub"))
                link = r"\href{" + tex(info["link"]) + "}{" + label + "}"
                right = link + (r"\enspace " if right else "") + right
            entry = r"\entry{" + tex(info["title"]) + "}{" + tex(info["detail"]) + "}{" + right + "}\n"
            if "organization" in info:
                entry += r"\textit{" + tex(info["organization"]) + r"}\par" + "\n"
            entries.append(entry + tex_bullets(bullets))
        if entries:
            sections.append(r"\heading{" + tex(heading) + "}\n" + "\\vspace{5pt}\n".join(entries))
    fields["sections"] = "".join(sections)
    fields["skills"] = "\n".join(r"\skill{" + tex(s["label"]) + "}{" + tex(s["items"]) + "}" for s in data["skills"])
    return Template((ROOT / "templates/resume.tex").read_text()).substitute(fields)


class PageLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.links = set(), []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if "id" in values:
            if values["id"] in self.ids:
                raise ValueError(f"Duplicate HTML id: {values['id']}")
            self.ids.add(values["id"])
        for attr in ("href", "src"):
            if values.get(attr):
                self.links.append(values[attr])


def validate_site(html, output, location=None):
    parser = PageLinks()
    parser.feed(html)
    root = output.resolve()
    base = location.parent if location else root
    for link in parser.links:
        parts = urlsplit(link)
        if parts.scheme in ("https", "mailto"):
            continue
        if parts.scheme or parts.netloc or parts.path.startswith("/"):
            raise ValueError(f"Unsafe or absolute link: {link}")
        if not parts.path:
            if parts.fragment not in parser.ids:
                raise ValueError(f"Broken section link: {link}")
            continue
        target = (base / unquote(parts.path)).resolve()
        if target.is_dir():
            target = target / "index.html"
        if not target.is_relative_to(root) or not target.is_file():
            raise ValueError(f"Missing or non-public local target: {link}")


def compile_resume(source):
    if not shutil.which("pdflatex"):
        raise ValueError("Install pdflatex (TeX Live), or omit --resume to use the existing PDF.")
    with tempfile.TemporaryDirectory(prefix="portfolio-resume-") as tmp:
        working = Path(tmp)
        (working / f"{RESUME_NAME}.tex").write_text(source)
        for _ in range(2):
            result = subprocess.run(
                ["pdflatex", "-no-shell-escape", "-interaction=nonstopmode", "-halt-on-error", f"{RESUME_NAME}.tex"],
                cwd=working, capture_output=True, text=True, check=False,
            )
            if result.returncode:
                raise ValueError("LaTeX compilation failed:\n" + result.stdout[-3500:])
        log = (working / f"{RESUME_NAME}.log").read_text()
        if not re.search(r"Output written on .*\(1 page,", log):
            raise ValueError("Resume exceeds one page. Shorten bullets or select fewer resume projects in content/profile.json.")
        if "Overfull \\hbox" in log or "Overfull \\vbox" in log:
            raise ValueError("Resume has overflowing text. Shorten the affected content before publishing.")
        return (working / f"{RESUME_NAME}.pdf").read_bytes()


def asset_paths(data):
    return [
        *PUBLIC_ASSETS, "assets/avatar_sketch_under_1mb.jpg",
        "assets/Kshitiz_Neupane_Measurement_Error.pdf", "styles.css", "assets/behavior.js",
        *(resume["file"] for resume in data["resumes"]), *project_assets(data),
    ]


def public_paths(data):
    return {
        ".nojekyll", "robots.txt", "sitemap.xml", *asset_paths(data),
        *(path + "index.html" for path in page_paths(data).values()),
    }


def build(output, include_resume=False):
    if output.resolve() == ROOT:
        raise ValueError("Use a separate build directory, such as dist")
    data = json.loads((ROOT / "content/profile.json").read_text())
    validate_content(data)
    sources = {r["variant"]: render_resume(data, r["variant"]) for r in data["resumes"]}
    source = sources["general"]
    pdfs = {}
    if include_resume:
        for resume in data["resumes"]:
            pdfs[resume["file"]] = compile_resume(sources[resume["variant"]])
        general = next(r["file"] for r in data["resumes"] if r["variant"] == "general")
        pdfs[PUBLIC_ASSETS[0]] = pdfs[general]
    views = render_views(data)
    paths = page_paths(data)
    if views.keys() != paths.keys():
        raise ValueError("Page manifest and rendered routes disagree")
    output.mkdir(parents=True, exist_ok=True)
    for asset in asset_paths(data):
        target = output / asset
        origin = ROOT / ("src/behavior.js" if asset == "assets/behavior.js" else asset)
        target.parent.mkdir(parents=True, exist_ok=True)
        if asset in pdfs:
            target.write_bytes(pdfs[asset])
        elif origin.resolve() != target.resolve():
            shutil.copy2(origin, target)
    for key, path in paths.items():
        target = output / path / "index.html"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(render_site(data, key, views))
    for path in paths.values():
        page = output / path / "index.html"
        validate_site(page.read_text(), output, page)
    urls = [f"{SITE_URL}/{path}" for path in paths.values()]
    sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    sitemap += "".join(f"  <url><loc>{escape(url)}</loc><lastmod>{data['updated']}</lastmod></url>\n" for url in urls)
    (output / "sitemap.xml").write_text(sitemap + "</urlset>\n")
    (output / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITE_URL}/sitemap.xml\n")
    (output / ".nojekyll").touch()
    (ROOT / "resume").mkdir(exist_ok=True)
    (ROOT / f"resume/{RESUME_NAME}.tex").write_text(source)
    print(f"Built {len(paths)} pages at {output}/index.html and checked all local links.")
    if include_resume:
        for file, payload in pdfs.items():
            (ROOT / file).write_bytes(payload)
        print("Compiled all five single-page resumes and checked for text overflow.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist", help="Directory for the public HTML and assets")
    parser.add_argument("--resume", action="store_true", help="Compile all public resume PDFs with pdflatex")
    args = parser.parse_args()
    try:
        build(args.output.resolve(), args.resume)
    except (ValueError, KeyError, OSError) as exc:
        parser.exit(1, f"Build failed: {exc}\n")
