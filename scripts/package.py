#!/usr/bin/env python3
"""Package the public site and the editable copy with separate file lists."""
import argparse
import json
from pathlib import Path
import zipfile

from build import ROOT, public_paths


def package(output):
    data = json.loads((ROOT / "content/profile.json").read_text())
    public = public_paths(data)
    source = {
        ".github/workflows/deploy.yml", ".gitignore", ".nojekyll", "README.md", "index.html",
        "package.json", "package-lock.json", "playwright.config.js", "styles.css",
        "content/profile.json", "content/resumes.json", "content/shiftguard.json",
        "src/App.jsx", "src/behavior.js", "templates/index.html", "templates/static.html",
        "templates/wmsv.html", "templates/resume.tex", "resume/Kshitiz-Neupane-Resume.tex",
        "scripts/build.py", "scripts/build-web.mjs", "scripts/shiftguard.py", "scripts/package.py",
        "docs/PROJECT-VISUALS.md", "docs/RESUME-NOTES.md",
        "tests/test_build.py", "tests/browser/navigation.spec.js",
        *(p for p in public if p.startswith("assets/") and p != "assets/behavior.js"),
    }
    output.mkdir(parents=True, exist_ok=True)
    for name, files, base in [
        ("portfolio-site.zip", public, ROOT / "dist"),
        ("portfolio-source.zip", source, ROOT),
    ]:
        missing = [p for p in files if not (base / p).is_file()]
        if missing:
            raise SystemExit(f"Missing inputs. Run npm run build before packaging. {missing}")
        with zipfile.ZipFile(output / name, "w", zipfile.ZIP_DEFLATED) as archive:
            for filename in sorted(files):
                archive.write(base / filename, filename)
        print(output / name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "packages")
    package(parser.parse_args().output)
