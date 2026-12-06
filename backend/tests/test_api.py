import json

import pandas as pd
from fastapi.testclient import TestClient

from app.config import MODEL_CONFIG_PATH, MODEL_PATH
from app.main import app
from app.services.feature_engineering import build_feature_data


def client():
    return TestClient(app)


def test_health_and_asset_endpoints():
    with client() as api:
        assert api.get("/").status_code == 200
        assert api.get("/health").json()["status"] == "ok"
        info = api.get("/model/info")
        assert info.status_code == 200
        configured = json.loads(MODEL_CONFIG_PATH.read_text(encoding="utf-8"))
        assert MODEL_PATH.name == configured["model_file"]
        assert info.json()["feature_columns"] == configured["feature_columns"]
        assert len(info.json()["feature_columns"]) == 17
        assert "epidemic" not in info.json()["feature_columns"]
        assert info.json()["target_column"] not in info.json()["feature_columns"]
        assert info.json()["model_name"] == configured["model_name"]
        assert info.json()["reported_metrics"] == {
            "mae": configured["metrics"]["test_mae"],
            "rmse": configured["metrics"]["test_rmse"],
            "r2": configured["metrics"]["test_r2"],
            "wape_percent": configured["metrics"]["test_wape"],
        }
        assert info.json()["evaluation_artifacts_available"] is False
        assert info.json()["data_summary"]["records"] == 9120
        assert info.json()["data_summary"]["product_store_combinations"] == 12


def test_recommendations_preserve_saved_decisions_and_warnings():
    with client() as api:
        response = api.get("/pricing/recommendations")
        assert response.status_code == 200
        records = response.json()["records"]
        assert len(records) == 12
        loss_record = next(row for row in records if row["product_id"] == "P0008")
        assert "LOSS_WARNING" in loss_record["warnings"]
        assert loss_record["decision"] == "REVIEW_REQUIRED"
        assert loss_record["action"] == "REVIEW_LOSS"
        assert loss_record["simulated_profit"] is None
        assert response.json()["simulated_cost_assumption"] is None
        assert api.get("/pricing/summary").json()["simulated_loss_cases"] == 1


def test_prediction_rejects_missing_features_and_predicts_with_exact_config():
    with client() as api:
        features = api.get("/model/features/P0001/S001").json()["features"]
        response = api.post("/predict", json={"features": features})
        assert response.status_code == 200
        assert response.json()["target"] == "units_sold"
        assert api.post("/predict", json={"features": {}}).status_code == 422
        missing_feature = dict(features)
        del missing_feature["sales_lag_7"]
        missing_response = api.post("/predict", json={"features": missing_feature})
        assert missing_response.status_code == 422
        assert "sales_lag_7" in missing_response.json()["detail"]
        with_epidemic = dict(features, epidemic=0)
        epidemic_response = api.post("/predict", json={"features": with_epidemic})
        assert epidemic_response.status_code == 422
        assert "unknown features: epidemic" in epidemic_response.json()["detail"]
        invalid_category = dict(features, weather_condition="Unknown")
        category_response = api.post("/predict", json={"features": invalid_category})
        assert category_response.status_code == 422
        assert "weather_condition must be one of the observed values" in category_response.json()["detail"]
        features["price"] = -1
        assert api.post("/predict", json={"features": features}).status_code == 422
        features = api.get("/model/features/P0001/S001").json()["features"]
        assert len(features) == 17
        assert "epidemic" not in features
        features["store_id"] = "S005"
        assert api.post("/predict", json={"features": features}).status_code == 422


def test_simulation_without_unit_cost_returns_only_sales_and_revenue():
    with client() as api:
        response = api.post(
            "/pricing/simulate",
            json={"product_id": "P0001", "store_id": "S001", "max_change_pct": 10},
        )
        assert response.status_code == 200
        result = response.json()
        assert result["decision"] == "HOLD_CURRENT_PRICE"
        assert result["unit_cost"] is None
        assert result["unit_cost_is_user_supplied"] is False
        assert result["current_price_source"] == "latest_observed_historical_price"
        assert result["historical_price_range"] == result["observed_price_range"]
        assert "do not prove causal price effects" in result["disclaimer"]
        assert all(row["simulated_profit"] is None for row in result["scenarios"])
        assert all(row["simulated_revenue"] is not None for row in result["scenarios"])
        assert all("PRICE_RESPONSE_UNRELIABLE" in row["warnings"] for row in result["scenarios"])
        assert all("LOSS_WARNING" not in row["warnings"] for row in result["scenarios"])
        assert len(result["scenarios"]) == 5

        loss_pair = api.post(
            "/pricing/simulate",
            json={"product_id": "P0008", "store_id": "S001", "max_change_pct": 10},
        )
        assert loss_pair.status_code == 200
        assert {
            "PRICE_RESPONSE_UNRELIABLE",
            "UPPER_BOUNDARY_WARNING",
            "LOSS_WARNING",
        }.issubset(set(loss_pair.json()["existing_decision_warnings"]))
        assert all(
            "LOSS_WARNING" not in row["warnings"]
            for row in loss_pair.json()["scenarios"]
        )


def test_simulation_with_unit_cost_uses_hypothetical_profit_formula():
    unit_cost = 52.75
    with client() as api:
        response = api.post(
            "/pricing/simulate",
            json={
                "product_id": "P0001",
                "store_id": "S001",
                "unit_cost": unit_cost,
                "max_change_pct": 10,
            },
        )
        assert response.status_code == 200
        result = response.json()
        assert result["unit_cost"] == unit_cost
        assert result["unit_cost_is_user_supplied"] is True
        for scenario in result["scenarios"]:
            expected = (scenario["candidate_price"] - unit_cost) * scenario["predicted_units_sold"]
            assert scenario["simulated_profit"] == round(expected, 2)


def test_simulation_flags_negative_profit_and_boundary_scenarios():
    with client() as api:
        response = api.post(
            "/pricing/simulate",
            json={
                "product_id": "P0001",
                "store_id": "S001",
                "unit_cost": 1_000_000,
                "max_change_pct": 50,
            },
        )
        assert response.status_code == 200
        scenarios = response.json()["scenarios"]
        assert any(
            scenario["simulated_profit"] < 0 and "LOSS_WARNING" in scenario["warnings"]
            for scenario in scenarios
        )
        assert any(
            not scenario["within_observed_price_range"]
            and "UPPER_BOUNDARY_WARNING" in scenario["warnings"]
            for scenario in scenarios
        )


def test_unknown_product_store_pair_is_rejected():
    with client() as api:
        response = api.post(
            "/pricing/simulate",
            json={"product_id": "UNKNOWN", "store_id": "S001", "max_change_pct": 10},
        )
        assert response.status_code == 404


def test_lag_and_rolling_features_use_only_prior_sales():
    history = pd.DataFrame(
        {
            "date": pd.date_range("2024-01-01", periods=15, freq="D"),
            "product_id": ["P0001"] * 15,
            "store_id": ["S001"] * 15,
            "units_sold": list(range(15)),
        }
    )
    features = build_feature_data(history)

    assert pd.isna(features.loc[0, "sales_lag_1"])
    assert features.loc[14, "sales_lag_1"] == 13
    assert features.loc[14, "sales_lag_7"] == 7
    assert features.loc[14, "sales_lag_14"] == 0
    assert features.loc[14, "sales_rolling_mean_7"] == 10
    assert features.loc[14, "sales_rolling_mean_14"] == 6.5
