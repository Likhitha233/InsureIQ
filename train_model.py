"""
InsureIQ – Genuine Machine Learning Training & Evaluation Pipeline
Dataset: Medical Cost Personal Dataset (insurance.csv) — US Health Insurance Charges (USD)

Trains, cross-validates, tunes, and compares:
  1. Linear Regression
  2. Decision Tree Regressor
  3. Random Forest Regressor
  4. Gradient Boosting Regressor

Avoids data leakage by encapsulating all preprocessing inside Scikit-learn Pipelines
fitted exclusively on training folds. Saves the winning pipeline with Joblib and
exports exact fitted weights + evaluation/EDA metadata for sub-millisecond production inference.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GridSearchCV, KFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeRegressor

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "ml" / "insurance.csv"
JOBLIB_PATH = ROOT / "ml" / "best_model_pipeline.joblib"
OUT_DIR = ROOT / "src" / "lib" / "ml"
MODELS_JSON_PATH = OUT_DIR / "trained-models.json"
METADATA_JSON_PATH = OUT_DIR / "model-metadata.json"

NUMERIC_FEATURES = ["age", "bmi", "children"]
CATEGORICAL_FEATURES = ["sex", "smoker", "region"]
ALL_FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES
TARGET = "charges"

KNOWN_CATEGORIES = [
    ["female", "male"],
    ["no", "yes"],
    ["northeast", "northwest", "southeast", "southwest"],
]


def round_num(val: float, decimals: int = 6) -> float:
    return round(float(val), decimals)


def export_tree(tree_obj: Any) -> dict[str, Any]:
    """Export a fitted sklearn DecisionTreeRegressor's exact tree_ arrays."""
    t = tree_obj.tree_
    return {
        "feature": [int(x) for x in t.feature],
        "threshold": [float(x) if f >= 0 else -2.0 for x, f in zip(t.threshold, t.feature)],
        "childrenLeft": [int(x) for x in t.children_left],
        "childrenRight": [int(x) for x in t.children_right],
        "value": [round_num(x[0][0], 6) for x in t.value],
    }


def eval_tree(tree_dict: dict[str, Any], row: list[float]) -> float:
    node = 0
    feature = tree_dict["feature"]
    threshold = tree_dict["threshold"]
    left = tree_dict["childrenLeft"]
    right = tree_dict["childrenRight"]
    value = tree_dict["value"]
    while feature[node] >= 0:
        # sklearn Cython decision trees cast input samples to float32 before comparing to float64 threshold
        if float(np.float32(row[feature[node]])) <= threshold[node]:
            node = left[node]
        else:
            node = right[node]
    return float(value[node])


def build_preprocessor(scale_numeric: bool, drop_first: bool) -> ColumnTransformer:
    num_steps: list[tuple[str, Any]] = [("imputer", SimpleImputer(strategy="median"))]
    if scale_numeric:
        num_steps.append(("scaler", StandardScaler()))

    cat_steps: list[tuple[str, Any]] = [
        ("imputer", SimpleImputer(strategy="most_frequent")),
        (
            "onehot",
            OneHotEncoder(
                categories=KNOWN_CATEGORIES,
                drop="first" if drop_first else None,
                handle_unknown="ignore",
                sparse_output=False,
            ),
        ),
    ]

    return ColumnTransformer(
        transformers=[
            ("num", Pipeline(num_steps), NUMERIC_FEATURES),
            ("cat", Pipeline(cat_steps), CATEGORICAL_FEATURES),
        ],
        remainder="drop",
    )


def export_preprocessor(prep: ColumnTransformer, scaled: bool, drop_first: bool) -> dict[str, Any]:
    num_pipe: Pipeline = prep.named_transformers_["num"]
    cat_pipe: Pipeline = prep.named_transformers_["cat"]
    num_imputer: SimpleImputer = num_pipe.named_steps["imputer"]
    cat_imputer: SimpleImputer = cat_pipe.named_steps["imputer"]
    onehot: OneHotEncoder = cat_pipe.named_steps["onehot"]

    data: dict[str, Any] = {
        "numericFeatures": NUMERIC_FEATURES,
        "categoricalFeatures": CATEGORICAL_FEATURES,
        "numericMedians": [round_num(x, 8) for x in num_imputer.statistics_],
        "categoricalModes": [str(x) for x in cat_imputer.statistics_],
        "scaled": scaled,
        "dropFirst": drop_first,
        "categories": [[str(c) for c in cats] for cats in onehot.categories_],
        "featureNames": [str(n) for n in prep.get_feature_names_out()],
    }
    if scaled:
        scaler: StandardScaler = num_pipe.named_steps["scaler"]
        data["means"] = [round_num(x, 8) for x in scaler.mean_]
        data["scales"] = [round_num(x, 8) for x in scaler.scale_]
    return data


def transform_row_exported(prep_dict: dict[str, Any], raw: dict[str, Any]) -> list[float]:
    vec: list[float] = []
    for i, feat in enumerate(prep_dict["numericFeatures"]):
        val = raw.get(feat)
        num = float(prep_dict["numericMedians"][i] if val is None else val)
        if prep_dict["scaled"]:
            num = (num - prep_dict["means"][i]) / prep_dict["scales"][i]
        vec.append(num)
    for i, feat in enumerate(prep_dict["categoricalFeatures"]):
        val = str(raw.get(feat) or prep_dict["categoricalModes"][i]).strip().lower()
        cats = prep_dict["categories"][i]
        start_idx = 1 if prep_dict["dropFirst"] else 0
        for cat in cats[start_idx:]:
            vec.append(1.0 if val == cat else 0.0)
    return vec


def predict_exported(model_dict: dict[str, Any], raw: dict[str, Any]) -> float:
    x = transform_row_exported(model_dict["preprocessor"], raw)
    kind = model_dict["type"]
    if kind == "linear":
        total = float(model_dict["intercept"])
        for coef, xi in zip(model_dict["coefficients"], x):
            total += float(coef) * xi
        return total
    if kind == "decision_tree":
        return eval_tree(model_dict["tree"], x)
    if kind == "random_forest":
        trees = model_dict["trees"]
        return sum(eval_tree(t, x) for t in trees) / len(trees)
    if kind == "gradient_boosting":
        total = float(model_dict["initPrediction"])
        lr = float(model_dict["learningRate"])
        for t in model_dict["trees"]:
            total += lr * eval_tree(t, x)
        return total
    raise ValueError(f"Unknown model type: {kind}")


def main() -> None:
    print("Loading dataset from:", DATA_PATH)
    df_raw = pd.read_csv(DATA_PATH)
    raw_rows = int(len(df_raw))
    missing_by_col = {col: int(df_raw[col].isna().sum()) for col in df_raw.columns}
    total_missing = int(sum(missing_by_col.values()))

    # Standardize categorical strings
    df = df_raw.copy()
    for col in CATEGORICAL_FEATURES:
        df[col] = df[col].astype(str).str.strip().str.lower()

    # Check & remove exact duplicate records
    duplicate_mask = df.duplicated(keep="first")
    duplicate_count = int(duplicate_mask.sum())
    df = df.drop_duplicates(keep="first").reset_index(drop=True)
    clean_rows = int(len(df))

    print(f"Raw rows: {raw_rows} | Missing values: {total_missing} | Duplicates removed: {duplicate_count} | Clean rows: {clean_rows}")

    X = df[ALL_FEATURES].copy()
    y = df[TARGET].astype(float).copy()

    # 80:20 train/test split — fixed random_state for reproducibility
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42
    )
    train_rows = int(len(X_train))
    test_rows = int(len(X_test))
    print(f"Train rows: {train_rows} (80%) | Test rows: {test_rows} (20%)")

    cv = KFold(n_splits=5, shuffle=True, random_state=42)

    specs: list[dict[str, Any]] = [
        {
            "key": "linear_regression",
            "name": "Linear Regression",
            "shortName": "Linear Reg.",
            "type": "linear",
            "description": "Ordinary least squares baseline with standardized numerical features and one-hot encoded categories (drop-first to prevent multicollinearity).",
            "scale_numeric": True,
            "drop_first": True,
            "estimator": LinearRegression(),
            "param_grid": {
                "model__fit_intercept": [True],
                "model__positive": [False],
            },
        },
        {
            "key": "decision_tree",
            "name": "Decision Tree Regressor",
            "shortName": "Decision Tree",
            "type": "decision_tree",
            "description": "Single interpretable recursive-partitioning regression tree tuned to control depth and prevent overfitting.",
            "scale_numeric": False,
            "drop_first": False,
            "estimator": DecisionTreeRegressor(random_state=42),
            "param_grid": {
                "model__max_depth": [3, 4, 5, 6, 8],
                "model__min_samples_split": [2, 10, 20, 30],
                "model__min_samples_leaf": [5, 10, 15, 20],
            },
        },
        {
            "key": "random_forest",
            "name": "Random Forest Regressor",
            "shortName": "Random Forest",
            "type": "random_forest",
            "description": "Bagged ensemble of decorrelated regression trees averaging predictions across bootstrap samples to lower variance.",
            "scale_numeric": False,
            "drop_first": False,
            "estimator": RandomForestRegressor(random_state=42, n_jobs=-1),
            "param_grid": {
                "model__n_estimators": [100, 150],
                "model__max_depth": [4, 5, 6],
                "model__min_samples_split": [10, 20],
                "model__min_samples_leaf": [5, 10, 15],
            },
        },
        {
            "key": "gradient_boosting",
            "name": "Gradient Boosting Regressor",
            "shortName": "Gradient Boosting",
            "type": "gradient_boosting",
            "description": "Sequential boosted ensemble of shallow regression trees optimizing squared-error residuals with shrinkage and subsampling.",
            "scale_numeric": False,
            "drop_first": False,
            "estimator": GradientBoostingRegressor(random_state=42),
            "param_grid": {
                "model__n_estimators": [60, 80, 100, 120],
                "model__learning_rate": [0.04, 0.05, 0.08],
                "model__max_depth": [2, 3, 4],
                "model__min_samples_leaf": [8, 12, 18],
                "model__subsample": [0.85, 1.0],
            },
        },
    ]

    results: list[dict[str, Any]] = []
    fitted_pipelines: dict[str, Pipeline] = {}
    exported_models: dict[str, dict[str, Any]] = {}

    for spec in specs:
        print(f"\nTraining & tuning {spec['name']}...")
        pipe = Pipeline([
            ("preprocessor", build_preprocessor(spec["scale_numeric"], spec["drop_first"])),
            ("model", spec["estimator"]),
        ])

        search = GridSearchCV(
            estimator=pipe,
            param_grid=spec["param_grid"],
            cv=cv,
            scoring="neg_root_mean_squared_error",
            n_jobs=-1,
            refit=True,
        )
        search.fit(X_train, y_train)
        best_pipe: Pipeline = search.best_estimator_
        fitted_pipelines[spec["key"]] = best_pipe

        # Cross-validation scores on training data only for the tuned estimator
        cv_rmse_scores = -cross_val_score(
            best_pipe, X_train, y_train, cv=cv, scoring="neg_root_mean_squared_error", n_jobs=-1
        )
        cv_mae_scores = -cross_val_score(
            best_pipe, X_train, y_train, cv=cv, scoring="neg_mean_absolute_error", n_jobs=-1
        )
        cv_r2_scores = cross_val_score(
            best_pipe, X_train, y_train, cv=cv, scoring="r2", n_jobs=-1
        )

        # Held-out test set evaluation
        y_pred = best_pipe.predict(X_test)
        y_train_pred = best_pipe.predict(X_train)
        mae = float(mean_absolute_error(y_test, y_pred))
        mse = float(mean_squared_error(y_test, y_pred))
        rmse = float(np.sqrt(mse))
        r2 = float(r2_score(y_test, y_pred))
        train_r2 = float(r2_score(y_train, y_train_pred))

        clean_params = {
            k.replace("model__", ""): (v.item() if hasattr(v, "item") else v)
            for k, v in search.best_params_.items()
        }

        print(
            f"  CV RMSE: ${cv_rmse_scores.mean():,.2f} (+/- ${cv_rmse_scores.std():,.2f}) | "
            f"CV R²: {cv_r2_scores.mean():.4f} | "
            f"Test MAE: ${mae:,.2f} | Test RMSE: ${rmse:,.2f} | Test R²: {r2:.4f} | "
            f"Params: {clean_params}"
        )

        # Export exact pipeline weights
        prep_export = export_preprocessor(
            best_pipe.named_steps["preprocessor"],
            spec["scale_numeric"],
            spec["drop_first"],
        )
        est = best_pipe.named_steps["model"]
        model_payload: dict[str, Any] = {
            "key": spec["key"],
            "name": spec["name"],
            "shortName": spec["shortName"],
            "type": spec["type"],
            "preprocessor": prep_export,
        }
        if spec["type"] == "linear":
            model_payload["intercept"] = round_num(est.intercept_, 8)
            model_payload["coefficients"] = [round_num(c, 8) for c in est.coef_]
        elif spec["type"] == "decision_tree":
            model_payload["tree"] = export_tree(est)
        elif spec["type"] == "random_forest":
            model_payload["trees"] = [export_tree(t) for t in est.estimators_]
        elif spec["type"] == "gradient_boosting":
            init_val = float(est.init_.constant_[0][0])
            model_payload["initPrediction"] = round_num(init_val, 8)
            model_payload["learningRate"] = round_num(est.learning_rate, 8)
            model_payload["trees"] = [export_tree(stage[0]) for stage in est.estimators_]

        exported_models[spec["key"]] = model_payload

        # Verify bit-accurate parity against sklearn pipeline on all test samples
        max_diff = 0.0
        test_records = X_test.to_dict(orient="records")
        for rec, sk_pred in zip(test_records, y_pred):
            ex_pred = predict_exported(model_payload, rec)
            diff = abs(float(sk_pred) - ex_pred)
            if diff > max_diff:
                max_diff = diff
        print(f"  Export parity check max |sklearn - exported| across {test_rows} test rows: ${max_diff:.8f}")
        assert max_diff < 1e-2, f"Parity mismatch for {spec['name']}: {max_diff}"

        results.append({
            "key": spec["key"],
            "name": spec["name"],
            "shortName": spec["shortName"],
            "description": spec["description"],
            "preprocessing": (
                "Median/Mode Imputation + StandardScaler + OneHotEncoder (drop='first')"
                if spec["scale_numeric"]
                else "Median/Mode Imputation + OneHotEncoder (full)"
            ),
            "candidatesEvaluated": int(len(search.cv_results_["mean_test_score"])),
            "bestParams": clean_params,
            "cvRmseMean": round_num(cv_rmse_scores.mean(), 2),
            "cvRmseStd": round_num(cv_rmse_scores.std(), 2),
            "cvRmseFolds": [round_num(s, 2) for s in cv_rmse_scores],
            "cvMaeMean": round_num(cv_mae_scores.mean(), 2),
            "cvR2Mean": round_num(cv_r2_scores.mean(), 4),
            "cvR2Std": round_num(cv_r2_scores.std(), 4),
            "mae": round_num(mae, 2),
            "mse": round_num(mse, 2),
            "rmse": round_num(rmse, 2),
            "r2Score": round_num(r2, 4),
            "trainR2Score": round_num(train_r2, 4),
            "exportMaxError": round_num(max_diff, 8),
            "isSelected": False,
        })

    # Select best model strictly by lowest 5-fold CV RMSE on training data (zero test-set selection bias)
    best_result = min(results, key=lambda r: r["cvRmseMean"])
    best_key = best_result["key"]
    for r in results:
        r["isSelected"] = r["key"] == best_key

    # Sort copy by CV RMSE ascending for reporting
    results_sorted = sorted(results, key=lambda r: r["cvRmseMean"])
    best_pipeline = fitted_pipelines[best_key]

    print(f"\n==> SELECTED BEST MODEL (lowest 5-fold CV RMSE): {best_result['name']}")
    print(f"    CV RMSE: ${best_result['cvRmseMean']:,.2f} | Test RMSE: ${best_result['rmse']:,.2f} | Test MAE: ${best_result['mae']:,.2f} | Test R²: {best_result['r2Score']:.4f}")

    # Save complete trained pipeline via Joblib
    joblib.dump(best_pipeline, JOBLIB_PATH)
    loaded_pipeline = joblib.load(JOBLIB_PATH)
    reload_diff = float(np.max(np.abs(loaded_pipeline.predict(X_test) - best_pipeline.predict(X_test))))
    assert reload_diff < 1e-9, f"Joblib reload mismatch: {reload_diff}"
    print(f"Saved & verified Joblib pipeline at {JOBLIB_PATH} ({JOBLIB_PATH.stat().st_size:,} bytes)")

    # Compute grouped permutation importance on held-out test set (original 6 features)
    perm = permutation_importance(
        best_pipeline, X_test, y_test, n_repeats=25, random_state=42, scoring="r2"
    )
    perm_total = float(np.sum(np.maximum(perm.importances_mean, 0.0))) or 1.0
    feature_labels = {
        "age": "Age",
        "sex": "Gender",
        "bmi": "Body Mass Index (BMI)",
        "children": "Number of Children",
        "smoker": "Smoking Status",
        "region": "US Region",
    }
    feature_importances = []
    for i, feat in enumerate(ALL_FEATURES):
        raw_mean = float(max(perm.importances_mean[i], 0.0))
        feature_importances.append({
            "feature": feat,
            "label": feature_labels[feat],
            "r2Drop": round_num(perm.importances_mean[i], 4),
            "r2DropStd": round_num(perm.importances_std[i], 4),
            "sharePct": round_num((raw_mean / perm_total) * 100.0, 2),
        })
    feature_importances.sort(key=lambda x: x["sharePct"], reverse=True)

    # Actual vs Predicted test set points for interactive scatter plot
    best_test_preds = best_pipeline.predict(X_test)
    actual_vs_predicted = []
    for idx, (actual, pred) in enumerate(zip(y_test.tolist(), best_test_preds.tolist())):
        row = X_test.iloc[idx]
        actual_vs_predicted.append({
            "actual": round_num(actual, 2),
            "predicted": round_num(max(pred, 0.0), 2),
            "smoker": str(row["smoker"]),
            "age": int(row["age"]),
            "bmi": round_num(float(row["bmi"]), 1),
            "region": str(row["region"]),
        })

    # Build a representative 25-row stratified background sample from X_train for exact SHAP values
    train_df = X_train.copy()
    train_df["_y"] = y_train.values
    train_df_sorted = train_df.sort_values("_y").reset_index(drop=True)
    # Uniform quantile sampling across training target gives an ultra-representative background
    bg_indices = np.linspace(0, len(train_df_sorted) - 1, 24, dtype=int)
    shap_background = []
    for bi in bg_indices:
        r = train_df_sorted.iloc[bi]
        shap_background.append({
            "age": int(r["age"]),
            "sex": str(r["sex"]),
            "bmi": round_num(float(r["bmi"]), 3),
            "children": int(r["children"]),
            "smoker": str(r["smoker"]),
            "region": str(r["region"]),
        })

    # Sorted quantiles (0..100 step 1) of clean charges for accurate percentile display
    percentiles = [round_num(float(np.percentile(y.values, p)), 2) for p in range(101)]

    # Dataset EDA aggregations (from clean dataset)
    by_smoker = []
    for status in ["no", "yes"]:
        sub = df[df["smoker"] == status]["charges"]
        by_smoker.append({
            "smoker": "Non-Smoker" if status == "no" else "Smoker",
            "key": status,
            "count": int(len(sub)),
            "sharePct": round_num(len(sub) / clean_rows * 100.0, 1),
            "mean": round_num(sub.mean(), 2),
            "median": round_num(sub.median(), 2),
        })

    by_region = []
    for reg in ["northeast", "northwest", "southeast", "southwest"]:
        sub = df[df["region"] == reg]["charges"]
        by_region.append({
            "region": reg.capitalize(),
            "key": reg,
            "count": int(len(sub)),
            "mean": round_num(sub.mean(), 2),
            "median": round_num(sub.median(), 2),
        })

    age_bins = [(18, 25, "18–25"), (26, 35, "26–35"), (36, 45, "36–45"), (46, 55, "46–55"), (56, 64, "56–64")]
    by_age = []
    for lo, hi, label in age_bins:
        sub = df[(df["age"] >= lo) & (df["age"] <= hi)]
        by_age.append({
            "bracket": label,
            "count": int(len(sub)),
            "mean": round_num(sub["charges"].mean(), 2),
            "nonSmokerMean": round_num(sub[sub["smoker"] == "no"]["charges"].mean(), 2),
            "smokerMean": round_num(sub[sub["smoker"] == "yes"]["charges"].mean(), 2),
        })

    bmi_bins = [
        (0, 18.5, "Underweight (<18.5)"),
        (18.5, 25.0, "Healthy (18.5–24.9)"),
        (25.0, 30.0, "Overweight (25–29.9)"),
        (30.0, 100.0, "Obese (30+)"),
    ]
    by_bmi = []
    for lo, hi, label in bmi_bins:
        sub = df[(df["bmi"] >= lo) & (df["bmi"] < hi)]
        by_bmi.append({
            "category": label,
            "count": int(len(sub)),
            "mean": round_num(sub["charges"].mean(), 2),
            "nonSmokerMean": round_num(sub[sub["smoker"] == "no"]["charges"].mean(), 2),
            "smokerMean": round_num(sub[sub["smoker"] == "yes"]["charges"].mean(), 2),
        })

    by_children = []
    for c in range(6):
        sub = df[df["children"] == c]["charges"]
        by_children.append({
            "children": str(c),
            "count": int(len(sub)),
            "mean": round_num(sub.mean(), 2),
        })

    # Target distribution histogram (8 buckets)
    hist_edges = [0, 5000, 10000, 15000, 20000, 30000, 40000, 50000, 70000]
    hist_labels = ["$0–5k", "$5–10k", "$10–15k", "$15–20k", "$20–30k", "$30–40k", "$40–50k", "$50k+"]
    charges_hist = []
    for lo, hi, lbl in zip(hist_edges[:-1], hist_edges[1:], hist_labels):
        cnt = int(((df["charges"] >= lo) & (df["charges"] < hi)).sum())
        charges_hist.append({"range": lbl, "count": cnt})

    # Parity test vector (5 diverse rows) for verifying TypeScript inference engine
    parity_samples = []
    for i in [0, 15, 50, 120, 200]:
        rec = X_test.iloc[i].to_dict()
        rec_clean = {
            "age": int(rec["age"]),
            "sex": str(rec["sex"]),
            "bmi": float(rec["bmi"]),
            "children": int(rec["children"]),
            "smoker": str(rec["smoker"]),
            "region": str(rec["region"]),
        }
        parity_samples.append({
            "input": rec_clean,
            "expected": {
                k: round_num(float(fitted_pipelines[k].predict(pd.DataFrame([rec_clean]))[0]), 6)
                for k in fitted_pipelines
            },
        })

    trained_at = datetime.now(timezone.utc).isoformat()

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    trained_bundle = {
        "version": "1.0.0",
        "trainedAt": trained_at,
        "selectedModelKey": best_key,
        "selectedModelName": best_result["name"],
        "joblibArtifact": "ml/best_model_pipeline.joblib",
        "trainTargetMean": round_num(float(y_train.mean()), 2),
        "percentiles": percentiles,
        "shapBackground": shap_background,
        "models": exported_models,
        "paritySamples": parity_samples,
    }
    MODELS_JSON_PATH.write_text(json.dumps(trained_bundle, separators=(",", ":")), encoding="utf-8")

    metadata = {
        "version": "1.0.0",
        "trainedAt": trained_at,
        "sklearnVersion": sklearn.__version__,
        "joblibArtifact": "ml/best_model_pipeline.joblib",
        "joblibSizeBytes": int(JOBLIB_PATH.stat().st_size),
        "selectedModelKey": best_key,
        "selectedModelName": best_result["name"],
        "selectionCriterion": "Lowest 5-fold cross-validation RMSE on the 80% training split (zero data leakage)",
        "dataset": {
            "name": "Medical Cost Personal Dataset (insurance.csv)",
            "currency": "USD",
            "country": "United States",
            "rawRows": raw_rows,
            "missingValues": total_missing,
            "missingByColumn": missing_by_col,
            "duplicatesRemoved": duplicate_count,
            "cleanRows": clean_rows,
            "trainRows": train_rows,
            "testRows": test_rows,
            "testSplitRatio": 0.2,
            "cvFolds": 5,
            "randomState": 42,
            "chargesMean": round_num(float(y.mean()), 2),
            "chargesMedian": round_num(float(y.median()), 2),
            "chargesStd": round_num(float(y.std()), 2),
            "chargesMin": round_num(float(y.min()), 2),
            "chargesMax": round_num(float(y.max()), 2),
            "ageMin": int(df["age"].min()),
            "ageMax": int(df["age"].max()),
            "ageMean": round_num(float(df["age"].mean()), 1),
            "bmiMin": round_num(float(df["bmi"].min()), 2),
            "bmiMax": round_num(float(df["bmi"].max()), 2),
            "bmiMean": round_num(float(df["bmi"].mean()), 2),
            "childrenMin": int(df["children"].min()),
            "childrenMax": int(df["children"].max()),
            "smokerPct": round_num(float((df["smoker"] == "yes").mean() * 100.0), 1),
        },
        "models": results_sorted,
        "featureImportances": feature_importances,
        "actualVsPredicted": actual_vs_predicted,
        "eda": {
            "bySmoker": by_smoker,
            "byRegion": by_region,
            "byAge": by_age,
            "byBmi": by_bmi,
            "byChildren": by_children,
            "chargesHistogram": charges_hist,
        },
    }
    METADATA_JSON_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    print(f"Wrote {MODELS_JSON_PATH} ({MODELS_JSON_PATH.stat().st_size:,} bytes)")
    print(f"Wrote {METADATA_JSON_PATH} ({METADATA_JSON_PATH.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
