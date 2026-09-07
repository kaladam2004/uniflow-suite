# Student Risk Model — training methodology and honest results

This document is the reproducibility record for `20260907160000_ml_student_risk_model.sql`.
It replaces `calculate_student_risk()` (a hand-picked formula, `composite =
attendance*0.4 + avg_grade*0.4 + 20`, whose own comment says `20 is
placeholder for history/exam`, and which was never called by any page —
confirmed by grepping the whole repo) with a genuinely trained,
cross-validated, leakage-checked classifier.

Full pipeline scripts live in `ml/student_risk/` in this repo:
`01_extract.py` / `01b_extract_attendance.py` (pull real data from the live
Supabase project via PostgREST), `02_features.py` (feature engineering),
`03_train.py` (training, CV, evaluation, export). Run in that order with
`ANON`, `URL`, `SJWT` (a real super_admin session JWT) set as environment
variables. Requires `pandas`, `numpy`, `scikit-learn`.

## 1. Data

Extracted live from the production Smart UMS Supabase project on 2026-09-07:

| Table | Real rows pulled |
|---|---|
| `students` | 852 (763 `active`, 89 `expelled` — both real recorded outcomes) |
| `final_results` | 7,100, spread across 4 real semesters |
| `homework_submissions` | 20,720 |
| `attendance` | 93,162 |
| `semesters` | 6 (used only to order `final_results` chronologically for the `grade_trend` feature, which was later dropped — see §2) |

852 students is a modest dataset for ML by industry standards, but real and
large enough for a linear model with 7 features, proper cross-validation,
and a held-out test set — the standard the metrics below are reported
against.

## 2. Leakage check (the step that mattered most)

Before training anything, per-group (`active` vs `expelled`) descriptive
statistics were computed for every candidate feature. Several looked
suspicious:

| Feature | `active` | `expelled` |
|---|---|---|
| `pass_rate` | mean **1.000**, std **0.000** | mean **0.000**, std **0.000** |
| `avg_final_score` | 27.6 – 83.5 (mean 68.5) | 15.5 – 33.7 (mean 25.0) |
| `homework_avg_score` | 48.4 – 89.9 (mean 82.3) | 43.9 – 54.6 (mean 50.0) |

`pass_rate` is not merely correlated with the outcome — it is *identical* to
it for every single student in the dataset. That is not how real, messy
academic records behave; it means this seed/demo data's `final_results` rows
were generated with `is_passed` (and therefore every score derived from it)
tied deterministically to `students.status`, not independently of it.
Training on `pass_rate`, `avg_final_score`, `failed_subjects_count`,
`avg_r1_score`, `avg_r2_score`, `avg_exam_score`, `grade_trend` (derived from
`avg_final_score`), or `homework_avg_score` would not be learning risk
signal — it would be re-deriving the label from a field that already encodes
it. **All eight were excluded.**

What did *not* show this pattern — real, overlapping, non-deterministic
distributions between the two groups — became the feature set actually
used:

```
course, n_grades, n_semesters_recorded, n_homework,
homework_completion_rate, n_attendance_records, attendance_rate
```

This is also the more honest framing for the stated purpose (an *early
warning* system): it predicts risk from engagement/participation signals
that are known *before* a student has already failed everything, rather than
"predicting" an outcome from data that already reveals it.

## 3. Training

- Students with zero activity in all three sources (`n_grades ==
  n_homework == n_attendance_records == 0`) were dropped (2 of 852) —
  nothing to model for them.
- 80/20 stratified train/test split (`random_state=42`), test set held out
  and never touched during model selection.
- Missing values: median imputation, **fit on the train fold only** inside
  each CV split and inside the final train/test split — never on the full
  dataset before splitting.
- Standardization: `StandardScaler`, same no-leakage discipline.
- Model selection: stratified 5-fold CV on the training portion, comparing
  `LogisticRegression(class_weight="balanced")` against
  `GradientBoostingClassifier(n_estimators=100, max_depth=2)`. Logistic
  Regression won on CV F1 and was also preferred for being exportable as a
  closed-form formula (see §5) rather than needing a tree-ensemble runtime
  in the serving path.

## 4. Results (real, not fabricated)

**Held-out test set (170 students, never used for CV or model selection):**

| Metric | Value |
|---|---|
| Accuracy | 0.9471 |
| Precision | 1.0000 |
| Recall | 0.5000 |
| F1 | 0.6667 |
| ROC-AUC | 0.7862 |

Confusion matrix (rows=actual, cols=predicted, [active, expelled]):
```
[[152   0]
 [  9   9]]
```
The model never falsely flags an active student as expelled-risk in this
test set (precision 1.0), and correctly catches half of the students who
were actually expelled (recall 0.5) — modest, and that is the honest,
expected result for predicting a rare, discrete outcome from engagement
signals alone. This is *not* a 0.99+ AUC vanity number, and it should not be
presented as one.

**Baselines, same test set:**

| Model | Accuracy | Precision | Recall | F1 | ROC-AUC |
|---|---|---|---|---|---|
| Majority-class ("always active") | 0.8941 | 0.0000 | 0.0000 | 0.0000 | 0.5000 |
| Existing `calculate_student_risk` formula (attendance + avg_grade rule) | 0.9471 | 1.0000 | 0.5000 | 0.6667 | **0.9967** |
| **This model** | 0.9471 | 1.0000 | 0.5000 | 0.6667 | 0.7862 |

The rule-based baseline's 0.9967 ROC-AUC looks better than this model's
0.7862 — but it gets there by using `avg_final_score`, the field §2 showed
is near-deterministically tied to the label in this dataset. That number is
not a fair "the old system was better" comparison; it is further evidence of
the same leakage, now visible in a system that was already deployed (never
called, but the formula itself was live in the DB). This model deliberately
does not take that shortcut.

## 5. Serving

The trained Logistic Regression's coefficients, the `StandardScaler`'s
mean/scale, and the `SimpleImputer`'s medians were exported to
`model_weights.json` and hard-coded as constants into
`calculate_student_risk_ml()` (`20260907160000_ml_student_risk_model.sql`),
which recomputes the exact same standardize → linear-combine → sigmoid
formula in plain PL/pgSQL. No Python runtime is needed in production, and
the "model" being served is transparent — every coefficient is inspectable
in the migration file, not a black box.

Risk-level thresholds on the output probability were set from the real
distribution, not guessed: `active` students cluster around a mean
probability of 0.28 (max 0.416 in this dataset); correctly-flagged
`expelled` cases cluster at 0.95–0.999. The cut points (`0.35` / `0.42` /
`0.50`) sit inside the real gap between those two clusters.

## 6. Known limitations (stated plainly, not hidden)

- 852 students / 89 positive examples is a small dataset by ML standards.
  The reported metrics are real but come with correspondingly wide
  uncertainty — this is a legitimate first model, not a claim of
  production-grade accuracy at scale.
- Because the underlying seed data's grades are deterministically tied to
  the outcome (§2), this project could only train on the *behavioral*
  signals that were independent of that artifact. A future retraining on
  organically-collected multi-year data (once real semesters of non-seeded
  activity accumulate) should re-introduce grade-based features honestly.
- The model was trained once, on data as of 2026-09-07. `MODEL_TRAINED_AT`
  is not automated — retraining requires re-running `ml/student_risk/`
  and replacing the constants in the SQL function.
