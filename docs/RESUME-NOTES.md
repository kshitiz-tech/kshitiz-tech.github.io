# Public résumé downloads

The menu contains five one-page versions. Their filenames preserve the existing public download URLs. The historical `Kshitiz-Neupane-Resume.pdf` address serves the same file as General.

| Version | Selection |
| --- | --- |
| ML Research | Filter-then-Verify, the TransformerLens notebook, measurement sensitivity, ShiftGuard and the AI internship |
| Data Science & ML | Distribution shift, Formula 1, Bayesian regression, measurement sensitivity and applied research |
| General | Research, software internships and selected applied projects |
| Software Engineering | The TruStory prototype, API testing, planning software, shared expenses and the notebook |
| Academic | University research, mathematical methods, teaching and service |

Contact details, school, experience, project URLs and technical skills come from `content/profile.json`. Each menu item has a variant key. The corresponding entry under `versions` in `content/resumes.json` specifies the order and selection of items. A selector such as `lens:1` uses only the first bullet. The internship has a fixed end date in December 2026. The graph paper is a preprint, and the TransformerLens link goes to the pull request.

To regenerate the public PDFs, use a TeX Live installation with pdfLaTeX, Latin Modern, geometry, xcolor and hyperref.

```sh
python3 scripts/build.py --resume
npm test
npm run test:browser
```

The first command compiles the five versions, checks each PDF for a single page and checks the TeX log for overflow. It writes the refreshed PDFs to `assets/` and the output folder. Inspect the PDFs before committing them. Ordinary builds reuse the checked-in PDFs and require only Node and Python.

The one-page WMSV research brief is a separate asset and has its own link on the research and study pages.
