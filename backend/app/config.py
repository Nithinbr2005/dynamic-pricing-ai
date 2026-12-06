import os
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
MODEL_PATH = PROJECT_ROOT / "models" / "dynamic_pricing_xgb_without_epidemic.pkl"
MODEL_CONFIG_PATH = PROJECT_ROOT / "model_config_without_epidemic.json"
SALES_DATA_PATH = PROJECT_ROOT / "data" / "raw" / "sales_data.csv"
RECOMMENDATIONS_PATH = PROJECT_ROOT / "reports" / "pricing_recommendations.csv"
configured_origins = os.getenv("FRONTEND_ORIGINS", "").strip()
if configured_origins:
    FRONTEND_ORIGINS = [
        origin.strip().rstrip("/")
        for origin in configured_origins.split(",")
        if origin.strip()
    ]
    if not FRONTEND_ORIGINS:
        raise ValueError("FRONTEND_ORIGINS must contain at least one valid origin.")
else:
    FRONTEND_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]
