from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class PredictionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    features: dict[str, Any]


class PricingSimulationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    product_id: str = Field(min_length=1)
    store_id: str = Field(min_length=1)
    unit_cost: float | None = Field(default=None, gt=0, le=1_000_000, allow_inf_nan=False)
    max_change_pct: float = Field(gt=0, le=50)


class StatusResponse(BaseModel):
    status: str
    message: str


class ModelInfoResponse(BaseModel):
    model_name: str
    target_column: str
    feature_columns: list[str]
    categorical_features: list[str]
    numerical_features: list[str]
    categories: dict[str, list[str]]
    available_combinations: list[dict[str, str]]
    data_summary: dict[str, Any]
    reported_metrics: dict[str, float]
    evaluation_artifacts_available: bool
    evaluation_artifacts_message: str


class PredictionResponse(BaseModel):
    prediction: float
    target: str
    product_id: str
    store_id: str
    units: str


class RecommendationsResponse(BaseModel):
    records: list[dict[str, Any]]
    simulated_cost_assumption: float | None
    disclaimer: str


class PricingSummaryResponse(BaseModel):
    total_combinations: int
    decision_counts: dict[str, int]
    warning_counts: dict[str, int]
    simulated_loss_cases: int
    current_price_hold_count: int
