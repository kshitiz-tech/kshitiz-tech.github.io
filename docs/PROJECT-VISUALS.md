# Project visuals

The project figures come from saved experiments, notebooks and application screenshots.

| Asset | Source |
| --- | --- |
| shiftguard.png | Local ShiftGuard `results/full/figures/failure_roc_curves.png` |
| shiftguard-auroc.png, shiftguard-heatmap.png, shiftguard-distance.png, shiftguard-warning.png | Local ShiftGuard full-run figures showing metric comparison, model/shift results, performance loss, and warning time |
| f1.png | Local F1_data_analysis `F1_data_analysis.ipynb`, cell 117, saved PNG output; historical pit-stop analysis, separate from the pre-race prediction metrics |
| f1-constructors.png, f1-heatmap.png, f1-grid-finish.png, f1-models.png | Local F1 analytics report figures covering constructor pit stops, seasons, grid/finish position, and model comparison |
| bayesian.png | Local Bayesian_Linear_Regression `Implementation_BLR.ipynb`, cell 52, saved PNG output; sorted predictions with ±2σ bands |
| bayesian-target.png, bayesian-residuals.png, bayesian-features.png, bayesian-posterior.png | Saved outputs from the local Bayesian regression notebook: target distribution, residual checks, and posterior uncertainty |
| pca.png | Local PCA_MNIST `assets/figures/pca-2d-projection.png`, also present in the public repository |
| pca-components.png, pca-reconstruction.png, pca-error.png | Local PCA_MNIST figures showing learned components, digit reconstruction, and error |
| manageyourhome.png | Supplied local screenshot `Screenshot_2026-09-27_15-13-42.png` |
| manageyourhome-login.png, manageyourhome-list.png, manageyourhome-details.png, manageyourhome-spending.png | Supplied local ManageYourHome screenshots from September 27, 2026 |
| workforge-review.png, workforge-dashboard.png, workforge-files.png, workforge-memory.png | User-provided ProjectOps Studio screenshots from September 27, 2026; main image and three gallery images |
| money-manager.svg | Portfolio-authored architecture diagram based on the local Final_Deliverable README; not a screenshot |
| wmsv.png | Original figure from the WMSV portfolio study showing possible reversals for 39 coefficients |

## Homepage and benchmark

The four small inline SVGs in `src/App.jsx` are visual cues beside the written findings. The first shows the six highest pooled ShiftGuard estimates and their bootstrap intervals. The second counts the WMSV results under two correction patterns. The other two illustrate the backward-pass comparison and an email graph.

The [ShiftGuard results](https://github.com/kshitiz-tech/ShiftGuard/blob/main/results/full/aggregate_summary.csv) supply the estimates. The chart includes the pooled benchmark and all three datasets. A raw KL divergence score was infinite in every input window and is explained in the text. Seven methods have finite scores.

To refresh the numbers from an exported run, use the following command, then check the findings in the project text and PDFs against the updated data.

```sh
python3 scripts/shiftguard.py path/to/results/full/aggregate_summary.csv
```

The [TransformerLens notebook](https://github.com/TransformerLensOrg/TransformerLens/pull/2154) compares backward-pass counts for one TinyStories example. The [Filter-then-Verify preprint](https://arxiv.org/abs/2605.17201) reports recall and precision at different stages. WMSV has a dedicated article and its original PDF. Ongoing work without a public artifact is described only at a high level.
