from __future__ import annotations

import pandas as pd


def load_sales_data(path: str) -> pd.DataFrame:
    data = pd.read_csv(path)
    required = {
        "Date", "Store ID", "Product ID", "Category", "Units Sold", "Price", "Discount",
        "Weather Condition", "Promotion", "Competitor Pricing", "Seasonality",
    }
    missing = sorted(required.difference(data.columns))
    if missing:
        raise ValueError(f"Sales data is missing required columns: {', '.join(missing)}")
    data = data.rename(
        columns={
            "Date": "date",
            "Store ID": "store_id",
            "Product ID": "product_id",
            "Units Sold": "units_sold",
            "Price": "price",
            "Discount": "discount",
            "Weather Condition": "weather_condition",
            "Promotion": "promotion",
            "Competitor Pricing": "competitor_pricing",
            "Seasonality": "seasonality",
        }
    )
    data["date"] = pd.to_datetime(data["date"], errors="raise")
    data = data[
        data["Category"].astype(str).str.strip().str.casefold() == "electronics"
    ].copy()
    data = data.drop(columns=["Epidemic"], errors="ignore")
    if data.empty:
        raise ValueError("The source dataset contains no Electronics records.")
    return data.sort_values(["product_id", "store_id", "date"]).reset_index(drop=True)


def build_feature_data(data: pd.DataFrame) -> pd.DataFrame:
    result = data.copy()
    keys = ["product_id", "store_id"]
    grouped = result.groupby(keys, sort=False)["units_sold"]
    for lag in (1, 7, 14):
        result[f"sales_lag_{lag}"] = grouped.shift(lag)

    prior_sales = grouped.shift(1)
    prior_groups = prior_sales.groupby([result[key] for key in keys], sort=False)
    for window in (7, 14):
        result[f"sales_rolling_mean_{window}"] = prior_groups.transform(
            lambda series: series.rolling(window, min_periods=window).mean()
        )
    result["sales_rolling_std_7"] = prior_groups.transform(
        lambda series: series.rolling(7, min_periods=7).std()
    )
    result["month"] = result["date"].dt.month
    result["day_of_week"] = result["date"].dt.day_of_week
    result["is_weekend"] = (result["day_of_week"] >= 5).astype(int)
    return result
