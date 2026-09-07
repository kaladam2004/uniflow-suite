"""
Train + evaluate a real supervised model for student-expulsion risk.

Methodology:
  1. Load real dataset.csv (built from live production data, 02_features.py).
  2. Drop rows with no academic signal at all (n_grades==0 AND n_homework==0
     AND n_attendance_records==0) — a student with zero real activity can't
     be meaningfully modeled; keeping them would just be noise/imputation
     guessing, not real signal.
  3. Median-impute remaining missing feature values (fit imputer on TRAIN
     fold only inside each CV split / inside the train split for the final
     model — never on the full dataset before splitting, to avoid leakage).
  4. Stratified 5-fold cross-validation on the training portion for model
     selection (Logistic Regression vs Gradient Boosting) and for the
     headline CV metrics.
  5. A held-out test set (never touched during CV/model selection) for the
     final, reported metrics.
  6. Two baselines: (a) majority-class predictor, (b) the existing
     rule-based calculate_student_risk formula, reimplemented exactly as it
     lives in 20260420000006_triple_core_upgrade.sql, using ONLY the
     features this dataset actually has an equivalent for (attendance_rate,
     avg_final_score) — the SQL's own "+20 placeholder for history/exam" is
     kept as a constant, exactly as deployed.
  7. Export the trained Logistic Regression's coefficients + the imputer's
     median values + the scaler's mean/scale as JSON, so the exact same
     linear formula can be re-implemented for serving (in a Postgres
     function) without needing a Python runtime in production.
"""
import json
import os

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score, roc_auc_score,
    confusion_matrix, classification_report,
)
from sklearn.model_selection import StratifiedKFold, train_test_split
from sklearn.preprocessing import StandardScaler

BASE = os.path.dirname(__file__)
DATA = os.path.join(BASE, "data")
RNG_SEED = 42

df_all = pd.read_csv(os.path.join(DATA, "dataset.csv"))
print("loaded dataset:", df_all.shape)

# Drop students with literally zero real academic activity — nothing to
# model, keeping them would be pure imputation, not signal.
has_signal = (df_all["n_grades"] > 0) | (df_all["n_homework"] > 0) | (df_all["n_attendance_records"] > 0)
df = df_all[has_signal].reset_index(drop=True)
print("after dropping zero-activity students:", df.shape)

y = (df["status"] == "expelled").astype(int).values
print("class balance: expelled=%d (%.1f%%) active=%d" % (
    y.sum(), 100 * y.mean(), (y == 0).sum()))

# ---- LEAKAGE CHECK (run before committing to a feature set) ----
# Per-group describe() on the raw data showed avg_final_score, pass_rate,
# failed_subjects_count, avg_r1/r2/exam_score, grade_trend and
# homework_avg_score are near-perfectly (in pass_rate's case EXACTLY,
# std=0.000 on both sides) separated by `status` — active students have
# pass_rate == 1.0 and expelled students pass_rate == 0.0 with zero
# variance in either group. That is not how real, messy academic records
# behave; it means this seed/demo data was generated with grades
# deterministically tied to the expelled/active label itself. Training on
# those fields would not be learning genuine risk signal, it would be
# re-deriving the label from a field that already encodes it — textbook
# leakage. They are excluded below. What's left (activity counts,
# attendance rate, homework completion rate) showed real, overlapping,
# non-deterministic distributions between the two groups — the honest
# feature set an early-warning system would actually have anyway, since it
# needs to flag risk *before* a student has already failed everything.
LEAKY_FEATURES_EXCLUDED = [
    "avg_final_score", "pass_rate", "failed_subjects_count",
    "avg_r1_score", "avg_r2_score", "avg_exam_score", "grade_trend",
    "homework_avg_score",
]
FEATURES = [
    "course", "n_grades", "n_semesters_recorded", "n_homework",
    "homework_completion_rate", "n_attendance_records", "attendance_rate",
]
print("excluded as leaky (near-deterministic vs label):", LEAKY_FEATURES_EXCLUDED)
print("honest feature set used for training:", FEATURES)
X = df[FEATURES].values.astype(float)

# ---- held-out test split (stratified, never touched by CV/model selection) ----
X_train, X_test, y_train, y_test, df_train, df_test = train_test_split(
    X, y, df, test_size=0.2, random_state=RNG_SEED, stratify=y
)
print(f"train={X_train.shape[0]} test={X_test.shape[0]}")


def make_pipeline_arrays(Xtr, Xte):
    """Fit imputer+scaler on train only, apply to both — no leakage."""
    imputer = SimpleImputer(strategy="median")
    Xtr_i = imputer.fit_transform(Xtr)
    Xte_i = imputer.transform(Xte)
    scaler = StandardScaler()
    Xtr_s = scaler.fit_transform(Xtr_i)
    Xte_s = scaler.transform(Xte_i)
    return Xtr_s, Xte_s, imputer, scaler


# ---- 5-fold stratified CV on the TRAIN portion for model selection ----
skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=RNG_SEED)

candidates = {
    "logistic_regression": lambda: LogisticRegression(
        max_iter=2000, class_weight="balanced", random_state=RNG_SEED),
    "gradient_boosting": lambda: GradientBoostingClassifier(
        n_estimators=100, max_depth=2, learning_rate=0.05, random_state=RNG_SEED),
}

cv_results = {}
for name, make_model in candidates.items():
    fold_metrics = []
    for tr_idx, val_idx in skf.split(X_train, y_train):
        Xtr_fold, Xval_fold = X_train[tr_idx], X_train[val_idx]
        ytr_fold, yval_fold = y_train[tr_idx], y_train[val_idx]
        Xtr_s, Xval_s, _, _ = make_pipeline_arrays(Xtr_fold, Xval_fold)
        model = make_model()
        model.fit(Xtr_s, ytr_fold)
        proba = model.predict_proba(Xval_s)[:, 1]
        pred = (proba >= 0.5).astype(int)
        fold_metrics.append({
            "accuracy": accuracy_score(yval_fold, pred),
            "precision": precision_score(yval_fold, pred, zero_division=0),
            "recall": recall_score(yval_fold, pred, zero_division=0),
            "f1": f1_score(yval_fold, pred, zero_division=0),
            "roc_auc": roc_auc_score(yval_fold, proba) if len(set(yval_fold)) > 1 else float("nan"),
        })
    avg = {k: float(np.mean([m[k] for m in fold_metrics])) for k in fold_metrics[0]}
    cv_results[name] = avg
    print(f"[CV] {name}: " + ", ".join(f"{k}={v:.3f}" for k, v in avg.items()))

best_name = max(cv_results, key=lambda n: cv_results[n]["f1"])
print("selected model (best CV F1):", best_name)

# ---- fit final model on full train, evaluate on held-out test ----
Xtr_s, Xte_s, imputer, scaler = make_pipeline_arrays(X_train, X_test)
final_model = candidates[best_name]()
final_model.fit(Xtr_s, y_train)
test_proba = final_model.predict_proba(Xte_s)[:, 1]
test_pred = (test_proba >= 0.5).astype(int)

test_metrics = {
    "accuracy": accuracy_score(y_test, test_pred),
    "precision": precision_score(y_test, test_pred, zero_division=0),
    "recall": recall_score(y_test, test_pred, zero_division=0),
    "f1": f1_score(y_test, test_pred, zero_division=0),
    "roc_auc": roc_auc_score(y_test, test_proba),
}
print("\n=== HELD-OUT TEST METRICS (real, never used in CV/training) ===")
for k, v in test_metrics.items():
    print(f"  {k}: {v:.4f}")
print(confusion_matrix(y_test, test_pred))
print(classification_report(y_test, test_pred, target_names=["active", "expelled"]))

# ---- BASELINE 1: majority-class predictor ----
majority_pred = np.zeros_like(y_test)  # always predicts "active" (majority)
baseline1 = {
    "accuracy": accuracy_score(y_test, majority_pred),
    "precision": precision_score(y_test, majority_pred, zero_division=0),
    "recall": recall_score(y_test, majority_pred, zero_division=0),
    "f1": f1_score(y_test, majority_pred, zero_division=0),
    "roc_auc": 0.5,
}
print("\n=== BASELINE 1: majority-class ===")
for k, v in baseline1.items():
    print(f"  {k}: {v:.4f}")

# ---- BASELINE 2: existing rule-based calculate_student_risk formula ----
# From 20260420000006_triple_core_upgrade.sql:
#   composite = attendance_pct*0.4 + avg_grade*0.4 + 20  (20 = literal placeholder)
#   risk_level: <30 critical, <50 high, <70 medium, else low
# We map "high or critical" -> predicted expelled=1, else 0, using the SAME
# real columns from our own dataset (attendance_rate*100, avg_final_score).
df_test = df_test.reset_index(drop=True)
att_pct = df_test["attendance_rate"].fillna(df_train["attendance_rate"].median()) * 100
avg_grade = df_test["avg_final_score"].fillna(df_train["avg_final_score"].median())
composite = att_pct * 0.4 + avg_grade * 0.4 + 20
rule_pred = (composite < 50).astype(int).values  # "high" or "critical" -> at-risk
baseline2 = {
    "accuracy": accuracy_score(y_test, rule_pred),
    "precision": precision_score(y_test, rule_pred, zero_division=0),
    "recall": recall_score(y_test, rule_pred, zero_division=0),
    "f1": f1_score(y_test, rule_pred, zero_division=0),
    "roc_auc": roc_auc_score(y_test, 100 - composite) if len(set(y_test)) > 1 else float("nan"),
}
print("\n=== BASELINE 2: existing calculate_student_risk rule-based formula ===")
for k, v in baseline2.items():
    print(f"  {k}: {v:.4f}")

# ---- export everything for the report + serving ----
report = {
    "model": best_name,
    "n_students_total": int(len(df_all)),
    "n_students_used": int(len(df)),
    "n_train": int(len(X_train)),
    "n_test": int(len(X_test)),
    "class_balance": {"expelled": int(y.sum()), "active": int((y == 0).sum())},
    "features": FEATURES,
    "cv_results_all_models": cv_results,
    "test_metrics": test_metrics,
    "baseline_majority_class": baseline1,
    "baseline_rule_based_existing_formula": baseline2,
}
json.dump(report, open(os.path.join(DATA, "report.json"), "w"), indent=2)
print("\nreport written to data/report.json")

if best_name == "logistic_regression":
    weights = {
        "features": FEATURES,
        "imputer_median": imputer.statistics_.tolist(),
        "scaler_mean": scaler.mean_.tolist(),
        "scaler_scale": scaler.scale_.tolist(),
        "coef": final_model.coef_[0].tolist(),
        "intercept": float(final_model.intercept_[0]),
    }
    json.dump(weights, open(os.path.join(DATA, "model_weights.json"), "w"), indent=2)
    print("logistic regression weights exported to data/model_weights.json")
else:
    print(f"NOTE: best model was {best_name} (not linear) — tree ensembles aren't")
    print("exportable as a simple weight vector; see report for guidance.")
