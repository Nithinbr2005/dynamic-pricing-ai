<<<<<<< HEAD
# Dynamic Pricing AI

A full-stack machine-learning portfolio application for observed-sales forecasting and transparent, hypothetical pricing analysis. A React + Vite dashboard calls a FastAPI service that loads and serves the **existing saved XGBoost pipeline**. The project does not train a model, apply prices, or claim a causal pricing effect.

## Project overview

- **Forecast target:** observed daily `units_sold`, not latent demand.
- **Saved model:** `models/dynamic_pricing_xgb_without_epidemic.pkl`.
- **Feature contract:** the exact 17 ordered inputs and feature types in `model_config_without_epidemic.json`; `epidemic` is not a prediction input.
- **Recommendation source:** the original 12 product-store decisions in `reports/pricing_recommendations.csv`.
- **Source data:** `data/raw/sales_data.csv`; the application selects the 9,120 Electronics records (10 products, 5 stores, 12 observed product-store combinations) from the larger source file.
- **Frontend:** React, Vite, Tailwind CSS, Recharts, Lucide React, Axios, React Router.
- **Backend:** FastAPI, Pydantic, Pandas, NumPy, Joblib, scikit-learn, XGBoost.

## Application features

1. **Overview** — dataset totals, reported model metrics, real saved decision and warning counts, and charts of hypothetical candidate-price changes. Saved cost-dependent profit values are withheld.
2. **Sales Forecasting** — choose a product/store pair, review and edit all 17 model inputs, and call the saved pipeline. Lag and rolling values are derived from prior observations for that pair; no arbitrary defaults are silently substituted.
3. **Pricing Simulator** — optionally enter a product-specific unit cost and set the maximum price-change range to generate five model-based hypothetical scenarios. Without cost, it reports predicted units and simulated revenue only; with cost, it calculates hypothetical simulated profit. The output retains `HOLD_CURRENT_PRICE`.
4. **Decision Intelligence** — filter and inspect the actual saved decisions, actions, latest observed historical prices and warnings. `P0008/S001` is visibly loss-flagged.
5. **Model Evaluation** — shows the reported aggregate test metrics. Actual-vs-predicted and residual charts are explicitly unavailable because saved test predictions/residuals were not supplied; no synthetic evaluation rows are generated.
6. **About Model** — dataset, feature engineering, model, evaluation, simulation methodology, and known limitations.

## Illustrative product catalog and photographs

The frontend has a centralized catalog mapping the ten source product IDs to demo-only display labels and locally stored category photographs. These labels and photos are illustrative metadata; they are not verified product identities and are not written into the dataset or model inputs. Images are served locally from `frontend/public/products/`; a shared SVG illustration is used if a photo fails to load. Photo source URLs and license details are documented in [frontend/PRODUCT_PHOTO_CREDITS.md](frontend/PRODUCT_PHOTO_CREDITS.md).

## Architecture

```text
frontend/
  src/
    components/       Shared layout and UI primitives
    pages/            Dashboard pages
    services/api.js   Centralized Axios client
backend/
  app/
    main.py           FastAPI app, lifespan and CORS
    model_loader.py   One-time asset load, validation and inference
    routes/           Model and pricing endpoints
    services/         Feature engineering and scenario calculations
  tests/              FastAPI TestClient tests
models/                Preserved trained pipelines
model_config_without_epidemic.json  Active 17-feature model contract
reports/               Preserved recommendation report
data/raw/               Original sales dataset
```

The backend loads the trained pipeline and configuration once during application startup. Requests are checked against the configured feature list and retain its order when passed to the model. The frontend obtains dashboard figures and decision rows from the API, rather than substituting made-up dashboard values.

## Installation

Requirements: Windows, Python 3.10+ and Node.js 18+ with npm. From PowerShell at the project root:

```powershell
# Backend environment (use the existing venv if it is valid)
.\venv\Scripts\python.exe -m pip install -r .\backend\requirements.txt

# Frontend packages
Set-Location .\frontend
npm install
Copy-Item .env.example .env
Set-Location ..
```

If you do not have a usable `venv`, create one before installing:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r .\backend\requirements.txt
```

The included `start.bat` prefers `.venv\Scripts\python.exe`, then `venv\Scripts\python.exe`, then the `python` available on PATH. Ensure the chosen Python environment has the backend requirements installed. The frontend defaults to `http://127.0.0.1:8000`; override this in `frontend/.env` with:

```env
VITE_API_URL=http://127.0.0.1:8000
```

FastAPI allows the local Vite origins by default. For a hosted frontend, set `FRONTEND_ORIGINS` to a comma-separated list of exact frontend origins (for example, in PowerShell: `$env:FRONTEND_ORIGINS = "https://dashboard.example.com"`) before starting the API.

## Run locally

### Start both applications

From the project root, double-click `start.bat`, or run:

```powershell
.\start.bat
```

Open the frontend at **http://localhost:5173**. The backend API is at **http://127.0.0.1:8000** and interactive API docs are at **http://127.0.0.1:8000/docs**.

### Start separately

Backend, from the project root:

```powershell
$env:PYTHONPATH = "$PWD\backend"
.\venv\Scripts\python.exe -m uvicorn app.main:app --app-dir .\backend --host 127.0.0.1 --port 8000
```

Frontend, in a second terminal:

```powershell
Set-Location .\frontend
npm run dev
```

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/` | API status |
| `GET` | `/health` | Model/data readiness |
| `GET` | `/model/info` | Exact feature contract, observed categories/pairs, dataset summary and reported metrics |
| `GET` | `/model/features/{product_id}/{store_id}` | Latest complete observed inputs, including derived history features |
| `POST` | `/predict` | Validate supplied feature set and predict observed daily units sold |
| `GET` | `/pricing/recommendations` | Return the 12 saved decisions and warnings, with latest observed historical price |
| `GET` | `/pricing/summary` | Counts from the saved decisions and warning distribution |
| `POST` | `/pricing/simulate` | Generate hypothetical candidate-price predictions and simulated financial calculations |

Example prediction body (the `features` object must contain all 17 configured keys, in the configuration-defined order):

```json
{
  "features": {
    "product_id": "P0001",
    "store_id": "S001",
    "price": 71.56,
    "discount": 10,
    "competitor_pricing": 66.66,
    "promotion": 0,
    "month": 1,
    "day_of_week": 1,
    "is_weekend": 0,
    "sales_lag_1": 105,
    "sales_lag_7": 62,
    "sales_lag_14": 35,
    "sales_rolling_mean_7": 92.4286,
    "sales_rolling_mean_14": 99.0714,
    "sales_rolling_std_7": 22.0141,
    "weather_condition": "Snowy",
    "seasonality": "Winter"
  }
}
```

Example simulation body:

```json
{
  "product_id": "P0001",
  "store_id": "S001",
  "max_change_pct": 10
}
```

`unit_cost` is optional. Omit it to receive predicted units and simulated revenue without a profit value. To calculate hypothetical simulated profit, provide a verified, product-specific unit cost; the API calculates `(candidate_price - unit_cost) × predicted_units_sold`.

## Model performance

Reported chronological test split:

| Metric | Value |
|---|---:|
| MAE | 17.8734 |
| RMSE | 23.6208 |
| R² | 0.6177 |
| WAPE | 20.79% |

R² of 0.6177 means approximately 61.77% of the variation in the held-out test data is explained by the regression model. It is **not** 61.77% prediction accuracy. WAPE-derived values are not presented as formal accuracy. This project does not report classification accuracy, precision, recall, F1, or MAPE.

## Pricing simulation limitations

This is a **model-based hypothetical what-if simulator**, not a validated causal pricing optimizer. The historical relationship between price and sales—and the model’s increasing-sales responses in hypothetical higher-price scenarios—does **not** show that raising a price causes sales to increase. Confounding and the observational design prevent a causal price-elasticity claim.

All 12 stored product-store combinations have `PRICE_RESPONSE_UNRELIABLE`, `UPPER_BOUNDARY_WARNING`, and `REVIEW_REQUIRED`. `P0008/S001` additionally has `LOSS_WARNING` and its saved action is `REVIEW_LOSS`; the other saved actions are `HOLD_CURRENT_PRICE`. The original recommendation CSV is preserved, but its cost-dependent profit values are withheld because they were calculated using an unverified shared demonstration cost.

The application preserves the saved decisions and warnings, labels scenario revenue/profit as simulated, does not approve any candidate price, and never applies price changes. Results at the edge of a tested range are boundary outcomes, not validated optimal prices. Candidate-price predictions use historical observational data and do not establish causal price effects.

## Tests and build

From PowerShell:

```powershell
$env:PYTHONPATH = "$PWD\backend"
.\venv\Scripts\python.exe -m pytest .\backend\tests -q
Set-Location .\frontend
npm run build
```

Tests cover loading the saved pipeline, feature count/order contract, health and information routes, actual saved recommendations and warnings, prediction validation, and hypothetical simulation safeguards.
=======
# dynamic-pricing-ai
Dynamic Pricing AI – ML-Based Sales Forecasting and Risk-Aware Pricing Simulation
>>>>>>> origin/main
code README.md

