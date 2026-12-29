"""Checks for content edits, escaping, broken navigation, and deployment boundaries."""

import copy
from html import escape
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("portfolio_build", ROOT / "scripts/build.py")
builder = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(builder)


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads((ROOT / "content/profile.json").read_text())

    def test_content_changes_reach_both_formats_and_are_escaped(self):
        self.data["profile"]["name"] = "A & B <Example>"
        html = builder.render_site(self.data)
        latex = builder.render_resume(self.data)
        self.assertIn("A &amp; B &lt;Example&gt;", html)
        self.assertIn(r"A \& B <Example>", latex)
        self.data["profile"]["intro"] = '<script>alert("bad")</script>'
        self.assertNotIn('<script>alert("bad")</script>', builder.render_site(self.data))

    def test_unsafe_urls_are_rejected(self):
        for url in ["javascript:alert(1)", "//example.com", "https://example.com/a b"]:
            self.data["projects"][0]["url"] = url
            with self.assertRaises(ValueError):
                builder.validate_content(self.data)

    def test_duplicate_project_ids_are_rejected(self):
        self.data["projects"].append(copy.deepcopy(self.data["projects"][0]))
        with self.assertRaises(ValueError):
            builder.validate_content(self.data)

    def test_projects_can_have_no_public_repository(self):
        self.data["projects"][0]["url"] = ""
        builder.validate_content(self.data)

    def test_resume_selection_changes_independently_of_website(self):
        self.data["projects"][0]["resume"] = False
        self.assertNotIn("ShiftGuard", builder.render_resume(self.data))
        self.assertTrue(self.data["projects"][0]["featured"])

    def test_shell_cannot_display_inactive_pages_before_react_loads(self):
        html = builder.render_site(self.data)
        self.assertIn('<div id="app"></div>', html)
        self.assertNotIn("<section", html)
        self.assertNotIn("data-panel", html)
        self.assertNotIn("portfolio.js", html)

    def test_broken_anchors_and_missing_assets_are_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            for html in ['<a href="#missing">Broken</a>', '<img src="missing.png">', '<p id="same"></p><p id="same"></p>']:
                with self.assertRaises(ValueError):
                    builder.validate_site(html, Path(tmp))

    def test_standalone_build_contains_only_public_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp)
            builder.build(output)
            files = {str(p.relative_to(output)) for p in output.rglob("*") if p.is_file()}
            bundles = {name for name in files if name.startswith("assets/app-") and name.endswith(".js")}
            self.assertEqual(len(bundles), 1)
            self.assertEqual(files - bundles, {"index.html", "styles.css", ".nojekyll", "robots.txt", "sitemap.xml", "research/index.html", "assets/Kshitiz_Neupane_Measurement_Error.pdf", *(f"projects/{project['id']}/index.html" for project in self.data["projects"]), "assets/favicon.svg", "assets/avatar_sketch_under_1mb.jpg", "assets/Kshitiz-Neupane-Resume.pdf", *(resume["file"] for resume in self.data["resumes"]), *builder.project_assets(self.data)})
            self.assertIn(next(iter(bundles)), (output / "index.html").read_text())
            self.assertNotIn("/home/", (output / "index.html").read_text())

    def test_search_pages_have_unique_canonical_urls_and_visible_content(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp)
            builder.build(output)
            home = (output / "index.html").read_text()
            research = (output / "research/index.html").read_text()
            project = (output / "projects/shiftguard/index.html").read_text()
            sitemap = (output / "sitemap.xml").read_text()
            self.assertIn('rel="canonical" href="https://kshitiz-tech.com/"', home)
            self.assertIn('rel="canonical" href="https://kshitiz-tech.com/research/"', research)
            self.assertIn('rel="canonical" href="https://kshitiz-tech.com/projects/shiftguard/"', project)
            wmsv = (output / "projects/wmsv/index.html").read_text()
            self.assertIn('../projects/wmsv/', research)
            self.assertIn('href="https://kshitiz-tech.com/projects/wmsv/"', wmsv)
            self.assertIn('https://kshitiz-tech.com/projects/wmsv/', sitemap)
            self.assertIn('352,040', wmsv)
            self.assertIn('href="../../assets/Kshitiz_Neupane_Measurement_Error.pdf"', wmsv)
            self.assertIn("Can distribution shift warn us", project)
            self.assertIn("shiftguard-auroc.png", project)
            self.assertIn("https://kshitiz-tech.com/projects/shiftguard/", sitemap)
            self.assertIn("Sitemap: https://kshitiz-tech.com/sitemap.xml", (output / "robots.txt").read_text())
            for resume in self.data["resumes"]:
                self.assertIn(resume["file"], (output / "assets/app.js").read_text() if (output / "assets/app.js").is_file() else " ".join(p.read_text() for p in output.glob("assets/app-*.js")))
                self.assertIn(escape(resume["label"]), project)


if __name__ == "__main__":
    unittest.main()
