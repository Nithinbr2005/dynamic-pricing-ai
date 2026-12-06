from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from app.config import (
    MODEL_CONFIG_PATH,
    MODEL_PATH,
    RECOMMENDATIONS_PATH,
    SALES_DATA_PATH,
)
from app.services.feature_engineering import build_feature_data, load_sales_data
from app.services.pricing_service import (
    BOUNDARY_WARNING,
    LOSS_WARNING,
    PRICE_WARNING,
    simulate_prices,
)

logger = logging.getLogger(__name__)
EVALUATION_MESSAGE = (
    "Saved test-set predictions and residuals are not available. The reported aggregate test "
    "metrics are shown as provided; no evaluation chart data is fabricated."
)


class ModelService:
    def __init__(
        self,
        model_path: Path = MODEL_PATH,
        config_path: Path = MODEL_CONFIG_PATH,
        sales_path: Path = SALES_DATA_PATH,
        recommendations_path: Path = RECOMMENDATIONS_PATH,
    ) -> None:
        for path in (model_path, config_path, sales_path, recommendations_path):
            if not path.is_file():
                raise FileNotFoundError(f"Required project asset was not found: {path}")
        with config_path.open(encoding="utf-8") as file:
            self.config = json.load(file)
        self.feature_columns: list[str] = self.config["feature_columns"]
        self.categorical_features: list[str] = self.config["categorical_features"]
        self.numerical_features: list[str] = self.config["numerical_features"]
        if self.config.get("feature_count") != 17 or len(self.feature_columns) != 17:
            raise ValueError("model_config_without_epidemic.json must define exactly 17 features.")
        if len(set(self.feature_columns)) != 17:
            raise ValueError("Feature columns must be unique.")
        if "epidemic" in self.feature_columns:
            raise ValueError("The without-epidemic model configuration must not include epidemic.")
        categorical = set(self.categorical_features)
        numerical = set(self.numerical_features)
        if categorical.intersection(numerical) or categorical.union(numerical) != set(self.feature_columns):
            raise ValueError("Categorical and numerical lists must partition configured features.")
        self.target_column = self.config.get("target_column") or self.config.get("target")
        if not self.target_column:
            raise ValueError("The model configuration must define its target column.")
        if self.target_column in self.feature_columns:
            raise ValueError("The target column cannot be included among model input features.")
        metrics = self.config.get("metrics")
        if not isinstance(metrics, dict):
            raise ValueError("The model configuration must include its reported metrics.")
        try:
            self.reported_metrics = {
                "mae": float(metrics["test_mae"]),
                "rmse": float(metrics["test_rmse"]),
                "r2": float(metrics["test_r2"]),
                "wape_percent": float(metrics["test_wape"]),
            }
        except (KeyError, TypeError, ValueError) as exc:
            raise ValueError("The model configuration is missing valid test metrics.") from exc

        logger.info("Loading trained model pipeline from %s", model_path)
        self.model = joblib.load(model_path)
        self.sales = load_sales_data(str(sales_path))
        self.feature_data = build_feature_data(self.sales)
        self.recommendations = pd.read_csv(recommendations_path).fillna("")
        required_report_columns = {
            "product_id", "store_id", "decision", "action", "warnings", "simulated_price",
        }
        missing_report_columns = sorted(required_report_columns.difference(self.recommendations.columns))
        if missing_report_columns:
            raise ValueError(
                f"Recommendation report is missing columns: {', '.join(missing_report_columns)}"
            )
        self._validate_model_pipeline()
        logger.info(
            "Loaded %d sales records, %d recommendations, and %d ordered features",
            len(self.sales), len(self.recommendations), len(self.feature_columns),
        )

    def _validate_model_pipeline(self) -> None:
        missing = sorted(set(self.feature_columns).difference(self.feature_data.columns))
        if missing:
            raise ValueError(f"Engineered source data is missing model features: {', '.join(missing)}")
        sample = self.feature_data.dropna(subset=self.feature_columns).tail(1)
        if sample.empty:
            raise ValueError("No complete feature row could be generated from the source sales data.")
        try:
            self.model.predict(sample[self.feature_columns])
        except Exception as exc:
            raise RuntimeError(f"Saved pipeline rejected configured feature order: {exc}") from exc

    def _pair_rows(self, product_id: str, store_id: str) -> pd.DataFrame:
        return self.feature_data[
            (self.feature_data["product_id"] == product_id)
            & (self.feature_data["store_id"] == store_id)
        ].sort_values("date")

    def latest_features(self, product_id: str, store_id: str) -> dict[str, Any]:
        rows = self._pair_rows(product_id, store_id).dropna(subset=self.feature_columns)
        if rows.empty:
            if self._pair_rows(product_id, store_id).empty:
                raise LookupError(f"Unknown product-store combination: {product_id}/{store_id}.")
            raise ValueError(
                f"No complete lag and rolling history is available for {product_id}/{store_id}."
            )
        latest = rows.iloc[-1]
        return {
            column: latest[column].item() if hasattr(latest[column], "item") else latest[column]
            for column in self.feature_columns
        }

    def _validate_features(self, features: dict[str, Any]) -> dict[str, Any]:
        expected, supplied = set(self.feature_columns), set(features)
        missing, extra = sorted(expected - supplied), sorted(supplied - expected)
        problems = []
        if missing:
            problems.append(f"missing features: {', '.join(missing)}")
        if extra:
            problems.append(f"unknown features: {', '.join(extra)}")
        if problems:
            raise ValueError("; ".join(problems))

        cleaned: dict[str, Any] = {}
        categories = {
            name: set(self.sales[name].dropna().astype(str).unique())
            for name in self.categorical_features
        }
        for name in self.feature_columns:
            value = features[name]
            if name in self.categorical_features:
                if not isinstance(value, str) or value not in categories[name]:
                    choices = ", ".join(sorted(categories[name]))
                    raise ValueError(f"{name} must be one of the observed values: {choices}.")
                cleaned[name] = value
                continue
            if isinstance(value, bool):
                raise ValueError(f"{name} must be numeric, not a boolean.")
            try:
                number = float(value)
            except (TypeError, ValueError) as exc:
                raise ValueError(f"{name} must be numeric.") from exc
            if not np.isfinite(number):
                raise ValueError(f"{name} must be a finite number.")
            cleaned[name] = number

        bounds = {
            "price": (0, None), "discount": (0, 100), "competitor_pricing": (0, None),
            "promotion": (0, 1), "month": (1, 12), "day_of_week": (0, 6),
            "is_weekend": (0, 1), "sales_lag_1": (0, None), "sales_lag_7": (0, None),
            "sales_lag_14": (0, None), "sales_rolling_mean_7": (0, None),
            "sales_rolling_mean_14": (0, None), "sales_rolling_std_7": (0, None),
        }
        for name, (minimum, maximum) in bounds.items():
            value = cleaned[name]
            invalid_min = value < minimum or (name == "price" and value == minimum)
            if invalid_min or (maximum is not None and value > maximum):
                raise ValueError(f"{name} is outside its valid range.")
        for name in ("promotion", "month", "day_of_week", "is_weekend"):
            if cleaned[name] != int(cleaned[name]):
                raise ValueError(f"{name} must be a whole number.")
        return cleaned

    def predict(self, features: dict[str, Any]) -> dict[str, Any]:
        validated = self._validate_features(features)
        pair_exists = (
            (self.sales["product_id"] == validated["product_id"])
            & (self.sales["store_id"] == validated["store_id"])
        ).any()
        if not pair_exists:
            raise ValueError(
                f"No observed product-store combination exists for "
                f"{validated['product_id']}/{validated['store_id']}."
            )
        ordered = pd.DataFrame([[validated[name] for name in self.feature_columns]],
                               columns=self.feature_columns)
        prediction = float(self.model.predict(ordered)[0])
        return {
            "prediction": prediction,
            "target": self.target_column,
            "product_id": validated["product_id"],
            "store_id": validated["store_id"],
            "units": "units/day",
            "features_used": validated,
        }

    def model_info(self) -> dict[str, Any]:
        pairs = self.sales[["product_id", "store_id"]].drop_duplicates().sort_values(
            ["product_id", "store_id"]
        )
        return {
            "model_name": self.config.get("model_name", "Saved XGBoost regression pipeline"),
            "target_column": self.target_column,
            "feature_columns": self.feature_columns,
            "categorical_features": self.categorical_features,
            "numerical_features": self.numerical_features,
            "categories": {
                name: sorted(self.sales[name].dropna().astype(str).unique().tolist())
                for name in self.categorical_features
            },
            "available_combinations": pairs.to_dict(orient="records"),
            "data_summary": {
                "records": int(len(self.sales)),
                "products": int(self.sales["product_id"].nunique()),
                "stores": int(self.sales["store_id"].nunique()),
                "product_store_combinations": int(len(pairs)),
                "date_start": self.sales["date"].min().strftime("%Y-%m-%d"),
                "date_end": self.sales["date"].max().strftime("%Y-%m-%d"),
            },
            "reported_metrics": self.reported_metrics,
            "evaluation_artifacts_available": False,
            "evaluation_artifacts_message": EVALUATION_MESSAGE,
        }

    def recommendations_response(self) -> dict[str, Any]:
        latest_prices = (
            self.sales.sort_values("date")
            .groupby(["product_id", "store_id"], as_index=False)
            .tail(1)[["product_id", "store_id", "price"]]
            .rename(columns={"price": "current_price"})
        )
        merged = self.recommendations.merge(latest_prices, on=["product_id", "store_id"], how="left")
        records = merged.to_dict(orient="records")
        for record in records:
            record["warnings"] = [
                warning.strip() for warning in str(record.get("warnings", "")).split(",")
                if warning.strip()
            ]
            record["simulated_profit"] = None
        return {
            "records": records,
            "simulated_cost_assumption": None,
            "disclaimer": (
                "Saved report profit estimates use an unverified cost assumption and are withheld. "
                "Enter a product-specific unit cost in the simulator to calculate hypothetical profit."
            ),
        }

    def pricing_summary(self) -> dict[str, Any]:
        decisions = self.recommendations["decision"].value_counts().to_dict()
        warning_counts = {}
        for warning in (PRICE_WARNING, BOUNDARY_WARNING, LOSS_WARNING):
            warning_counts[warning] = int(
                self.recommendations["warnings"].astype(str).str.split(",")
                .map(lambda items: warning in [item.strip() for item in items]).sum()
            )
        return {
            "total_combinations": int(len(self.recommendations)),
            "decision_counts": {str(key): int(value) for key, value in decisions.items()},
            "warning_counts": warning_counts,
            "simulated_loss_cases": warning_counts[LOSS_WARNING],
            "current_price_hold_count": int(
                (self.recommendations["action"] == "HOLD_CURRENT_PRICE").sum()
            ),
        }

    def simulate(self, product_id: str, store_id: str, unit_cost: float | None,
                 max_change_pct: float) -> dict[str, Any]:
        features = self.latest_features(product_id, store_id)
        history = self._pair_rows(product_id, store_id).dropna(subset=["price", "units_sold"])
        if history.empty:
            raise ValueError(f"No pricing history is available for {product_id}/{store_id}.")
        recommendation = self.recommendations[
            (self.recommendations["product_id"] == product_id)
            & (self.recommendations["store_id"] == store_id)
        ]
        if recommendation.empty:
            raise LookupError(f"No recommendation record exists for {product_id}/{store_id}.")
        warnings = [
            item.strip() for item in str(recommendation.iloc[0]["warnings"]).split(",") if item.strip()
        ]
        correlation = history["price"].corr(history["units_sold"])
        return simulate_prices(
            self.model, features, self.feature_columns, history["price"], unit_cost,
            max_change_pct, float(correlation) if pd.notna(correlation) else None, warnings,
        )
