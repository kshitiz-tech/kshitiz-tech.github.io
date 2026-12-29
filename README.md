# Kshitiz Neupane

[Portfolio](https://kshitiz-tech.com/) · [Research](https://kshitiz-tech.com/research/) · [Projects](https://kshitiz-tech.com/work/)

The portfolio opens with four research results, the original pencil portrait and a light piano motif. React generates the HTML at build time. Visitors receive the HTML, one stylesheet and a small interaction script. The site uses system fonts and serves all of its assets locally.

## Local preview

Use Node.js 20 or newer and Python 3.10 or newer.

```sh
npm ci
npm run build
npm run dev
```

Open [the local site](http://127.0.0.1:4173/). The server exposes only `dist/`. A built copy also works directly from `dist/index.html` with the rest of the folder intact. The source directory’s index file is a shortcut to that build.

## Edit the site

| What to change | Where to edit |
| --- | --- |
| Bio, projects, experience, paper links, menu order and current work | `content/profile.json` |
| Homepage, research, projects, about page and navigation | `src/App.jsx` |
| Colors, type, spacing and responsive layouts | `styles.css` |
| Menu, filters, comparison and offline links | `src/behavior.js` |
| ShiftGuard scores, limits and dataset names | `content/shiftguard.json` |
| WMSV article, threshold and example | `templates/wmsv.html` |
| Public résumé selections and formatting | `content/resumes.json` and `templates/resume.tex` |
| Page metadata, sitemap, link checks and PDF builds | `scripts/build.py` |
| React rendering and page template | `scripts/build-web.mjs` and `templates/static.html` |

Set the update date in the profile after changing the content. For chart and image provenance, see [Project visuals](docs/PROJECT-VISUALS.md). [Résumé notes](docs/RESUME-NOTES.md) describe how to update the downloadable files.

The canonical routes are `/`, `/research/`, `/work/`, `/about/`, `/now/` and `/projects/<id>/`. The homepage preserves the earlier hash links, including `#project/wmsv`. Relative links also work under a repository subpath. A shared link to a project category uses the `category` query parameter on the archive.

## Verify and publish

```sh
npm test
npm run build
npm run test:browser
npm run package
```

The browser suite uses Google Chrome from `/usr/bin/google-chrome` or the path supplied by `CHROME_BIN`. Without a system Chrome, run `npx playwright install chromium`. The tests cover desktop, tablet, mobile, responsive breakpoints, legacy addresses, keyboard controls, the five downloads and pages with JavaScript disabled.

GitHub Actions checks branches under `preview/` and pull requests to main. Only a successful build on main publishes `dist/` to GitHub Pages. The preview workflow saves screenshots for three days.

The packaging command writes two ZIP files under `packages/`. The site archive contains only the files for hosting. The source archive has the components, templates, data, tests and referenced assets. Dependencies are installed from the lockfile.
