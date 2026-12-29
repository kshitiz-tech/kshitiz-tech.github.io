"""Checks for content edits, escaping, broken navigation, and deployment boundaries."""

import copy
from html import escape
import importlib.util
import json
import re
import xml.etree.ElementTree as ET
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
        self.assertIn("&lt;script&gt;", builder.render_site(self.data))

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

    def test_distinct_current_resume_versions(self):
        sources = {item["variant"]: builder.render_resume(self.data, item["variant"]) for item in self.data["resumes"]}
        self.assertEqual(len(set(sources.values())), 5)
        for name, source in sources.items():
            self.assertIn("3.989 / 4.000", source)
            if "TruStory" in source:
                self.assertIn("TruStory prototype", source)
                self.assertIn("Aug. 2026 -- Dec. 2026", source)
        self.assertIn("TransformerLens/pull/2154", sources["research"])
        self.assertIn("0.799", sources["data"])
        self.assertIn("VeritasERP", sources["software"])
        self.assertIn("Teaching and service", sources["academic"])

    def test_all_research_links_must_be_safe(self):
        for group, key in [("publication", "scholar_url"), ("lens", "url"), ("lens", "pr")]:
            row = copy.deepcopy(self.data)
            row["research"][group][key] = "javascript:bad()"
            with self.assertRaises(ValueError):
                builder.validate_content(row)
        self.data["research"]["drift"]["projectId"] = "missing"
        with self.assertRaises(ValueError):
            builder.validate_content(self.data)

    def test_broken_anchors_and_missing_assets_are_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            for html in ['<a href="#missing">Broken</a>', '<img src="missing.png">',
                         '<p id="same"></p><p id="same"></p>', '<a href="../../">',
                         '<a href="//other.example.org">', '<a href="javascript:bad()">']:
                with self.assertRaises(ValueError):
                    builder.validate_site(html, Path(tmp))


class OutputTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT / "content/profile.json").read_text())
        folder = tempfile.TemporaryDirectory()
        cls.addClassCleanup(folder.cleanup)
        cls.output = Path(folder.name)
        builder.build(cls.output)

    def html(self, path=""):
        return (self.output / path / "index.html").read_text()

    def test_standalone_build_contains_only_public_files(self):
        files = {str(p.relative_to(self.output)) for p in self.output.rglob("*") if p.is_file()}
        self.assertSetEqual(files, builder.public_paths(self.data))
        self.assertEqual([p for p in files if p.endswith(".js")], ["assets/behavior.js"])
        self.assertLess((self.output / "assets/behavior.js").stat().st_size, 10000)
        self.assertFalse(any(p.endswith((".py", ".jsx", ".tex", ".json", ".log", ".md")) for p in files))

    def test_html_is_readable_without_javascript_and_isolated_by_route(self):
        for route, path in builder.page_paths(self.data).items():
            with self.subTest(route=route):
                html = self.html(path)
                self.assertEqual(re.findall(r'data-page="([^"]+)"', html), [route])
                self.assertEqual(len(re.findall(r"<h1[ >]", html)), 1)
                self.assertIn('id="main"', html)
                self.assertIn('class="skip-link"', html)
                self.assertNotIn("/home/", html)
                self.assertNotIn("node_modules/", html)
                self.assertIn("assets/behavior.js?v=", html)
                self.assertNotIn(self.data["profile"]["phone"], html)
                for pdf in self.data["resumes"]:
                    self.assertIn(pdf["file"], html)
                    self.assertIn(escape(pdf["label"]), html)

    def test_static_routes_and_search_metadata(self):
        paths = builder.page_paths(self.data)
        site = builder.SITE_URL
        sitemap = ET.parse(self.output / "sitemap.xml")
        urls = {p.text for p in sitemap.findall(".//{*}loc")}
        self.assertSetEqual(urls, {site + "/" + p for p in paths.values()})
        self.assertIn("Sitemap: " + site + "/sitemap.xml", (self.output / "robots.txt").read_text())
        for path in paths.values():
            html = self.html(path)
            self.assertIn(f'rel="canonical" href="{site}/{path}"', html)
            data = re.search(r'<script type="application/ld\+json">(.*?)</script>', html)
            page, person = json.loads(data[1])["@graph"]
            self.assertEqual(page["url"], site + "/" + path)
            self.assertEqual(person["@type"], "Person")
            self.assertIn("affiliation", person)
            self.assertNotIn("alumniOf", person)
        self.assertIn('href="projects/wmsv/"', self.html())
        self.assertIn('href="../projects/wmsv/"', self.html("research"))
        self.assertIn("3.989 / 4.000", self.html("about"))
        self.assertNotIn("4.0 / 4.0", self.html("about"))
        self.assertIn("prototype", self.html("about"))

    def test_support_old_addresses(self):
        html = self.html()
        for key in ["research", "about", "now", "work", *("project/" + p["id"] for p in self.data["projects"])]:
            self.assertIn('"' + key + '": "', html)
        self.assertIn("location.replace(", html)

    def test_studies_link_to_evidence(self):
        home = self.html()
        for label in ("ShiftGuard", "WMSV", "Jacobian Scopes", "Filter-then-Verify", "Carpe Diem"):
            self.assertIn(label, home)
        research = self.html("research")
        for expected in ("https://arxiv.org/abs/2605.17201", "/TransformerLens/pull/2154",
                         "Jacobian_Scopes_Demo.ipynb", "Preprint", "TinyStories-1M"):
            self.assertIn(expected, research)
        wmsv = self.html("projects/wmsv")
        self.assertIn("352,040", wmsv)
        self.assertIn('href="../../assets/Kshitiz_Neupane_Measurement_Error.pdf"', wmsv)
        self.assertIn('type="range"', wmsv)
        self.assertIn('id="sign"', wmsv)

    def test_no_duplicate_figures(self):
        for item in self.data["projects"]:
            if item["id"] == "wmsv":
                continue
            page = self.html("projects/" + item["id"])
            expected = [item["image"], *(g["image"] for g in item.get("gallery", []))]
            actual = re.findall(r'<img [^>]*src="../../([^"]+)"', page)
            self.assertEqual(actual, expected)

    def test_shiftguard_has_labeled_intervals_for_all_datasets(self):
        html = self.html("projects/shiftguard")
        data = json.loads((ROOT / "content/shiftguard.json").read_text())
        self.assertEqual(data["all"]["windows"], sum(v["windows"] for k, v in data.items() if k != "all"))
        self.assertEqual(html.count("<table>"), 4)
        for key, group in data.items():
            self.assertIn('id="scope-' + key + '"', html)
            self.assertEqual(len(group["scores"]), 7)
            previous = 1
            for score in group["scores"]:
                self.assertTrue(0 <= score["low"] <= score["auc"] <= score["high"] <= 1)
                self.assertLessEqual(score["auc"], previous)
                previous = score["auc"]
                self.assertIn(f"{score['low']:.3f}–{score['high']:.3f}", html)
        self.assertEqual(data["all"]["scores"][0]["auc"], 0.799)
        self.assertIn("0.760–0.832", html)
        self.assertIn("427 of 3,200", html)
        self.assertIn("aggregate_summary.csv", html)


if __name__ == "__main__":
    unittest.main()
