"""Export the portfolio's small chart dataset from ShiftGuard's public results."""

import argparse
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
METRICS = {
    "wasserstein_max": "Max. Wasserstein",
    "mmd_rbf": "MMD",
    "sliced_wasserstein": "Sliced Wasserstein",
    "wasserstein_mean": "Mean Wasserstein",
    "psi": "PSI",
    "kl_smoothed_shift_to_reference": "Smoothed KL",
    "wasserstein_median": "Median Wasserstein",
}
SCOPES = {
    "all": "Pooled",
    "electricity": "Electricity",
    "spambase": "Spambase",
    "breast_cancer": "Breast cancer",
}
FIELDS = ("failure_roc_auc", "failure_roc_auc_ci_low", "failure_roc_auc_ci_high")


def extract(source):
    with source.open(newline="", encoding="utf-8") as csv_file:
        rows = list(csv.DictReader(csv_file))
    result = {}
    for key, label in SCOPES.items():
        group = [r for r in rows if r["scope_value"] == key and r["scope_type"] in {"overall", "dataset"}]
        by_name = {r["distance_name"]: r for r in group}
        if len(by_name) != 8 or len(group) != 8:
            raise ValueError(f"Expected one row per metric for {key}")
        raw_kl = by_name["kl_raw_shift_to_reference"]
        if float(raw_kl["finite_percentage"]) != 0:
            raise ValueError("Update the explanation of raw KL before publishing this run.")
        scores = []
        for name, metric in METRICS.items():
            auc, low, high = [round(float(by_name[name][f]), 3) for f in FIELDS]
            if not 0 <= low <= auc <= high <= 1:
                raise ValueError(f"Invalid ROC-AUC or interval for {key}/{name}")
            scores.append(dict(metric=metric, auc=auc, low=low, high=high))
        scores.sort(key=lambda v: -v["auc"])
        result[key] = dict(label=label, windows=int(raw_kl["windows"]), scores=scores)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="ShiftGuard results/full/aggregate_summary.csv")
    args = parser.parse_args()
    (ROOT / "content/shiftguard.json").write_text(json.dumps(extract(args.source), indent=2) + "\n")
