from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd


PRICE_WARNING = "PRICE_RESPONSE_UNRELIABLE"
BOUNDARY_WARNING = "UPPER_BOUNDARY_WARNING"
LOSS_WARNING = "LOSS_WARNING"


def simulate_prices(
    model: Any,
    features: dict[str, Any],
    feature_columns: list[str],
    observed_prices: pd.Series,
    unit_cost: float | None,
    max_change_pct: float,
    correlation: float | None,
    existing_warnings: list[str],
) -> dict[str, Any]:
    price = float(features["price"])
    delta = max_change_pct / 100
    candidates = np.linspace(price * (1 - delta), price * (1 + delta), 5)
    historical_min, historical_max = float(observed_prices.min()), float(observed_prices.max())
    scenarios = []
    for candidate in candidates:
        candidate_price = round(float(candidate), 2)
        row = dict(features)
        row["price"] = candidate_price
        predicted = float(model.predict(pd.DataFrame([row], columns=feature_columns))[0])
        predicted_units = round(predicted, 4)
        scenario_warnings = [PRICE_WARNING]
        if candidate_price < historical_min or candidate_price > historical_max:
            scenario_warnings.append(BOUNDARY_WARNING)
        profit = None
        if unit_cost is not None:
            profit = round((candidate_price - unit_cost) * predicted_units, 2)
            if profit < 0:
                scenario_warnings.append(LOSS_WARNING)
        scenarios.append(
            {
                "candidate_price": candidate_price,
                "predicted_units_sold": predicted_units,
                "simulated_revenue": round(predicted_units * candidate_price, 2),
                "simulated_profit": profit,
                "warnings": scenario_warnings,
                "within_observed_price_range": bool(
                    historical_min <= candidate_price <= historical_max
                ),
            }
        )
    return {
        "product_id": str(features["product_id"]),
        "store_id": str(features["store_id"]),
        "current_price": round(price, 2),
        "current_price_source": "latest_observed_historical_price",
        "unit_cost": round(float(unit_cost), 2) if unit_cost is not None else None,
        "unit_cost_is_user_supplied": unit_cost is not None,
        "max_change_pct": float(max_change_pct),
        "observed_price_range": {"min": round(historical_min, 2), "max": round(historical_max, 2)},
        "historical_price_range": {"min": round(historical_min, 2), "max": round(historical_max, 2)},
        "price_response_correlation": round(float(correlation), 4) if correlation is not None else None,
        "correlation_interpretation": (
            "Historical association only; this correlation does not establish a causal price effect."
        ),
        "boundary_interpretation": (
            "A candidate at the edge of a tested price range is a search-boundary result, "
            "not a validated optimal price."
        ),
        "existing_decision_warnings": existing_warnings,
        "scenarios": scenarios,
        "decision": "HOLD_CURRENT_PRICE",
        "disclaimer": (
            "Hypothetical predictions from historical observational data do not prove causal price effects. "
            "Revenue and profit are simulated, not actual. Profit is calculated only when you provide "
            "a unit cost. No candidate is approved or automatically applied."
        ),
    }
