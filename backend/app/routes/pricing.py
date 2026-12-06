from fastapi import APIRouter, HTTPException, Request

from app.schemas import PricingSimulationRequest, PricingSummaryResponse, RecommendationsResponse

router = APIRouter(prefix="/pricing", tags=["pricing"])


@router.get("/recommendations", response_model=RecommendationsResponse)
def recommendations(request: Request):
    return request.app.state.model_service.recommendations_response()


@router.get("/summary", response_model=PricingSummaryResponse)
def summary(request: Request):
    return request.app.state.model_service.pricing_summary()


@router.post("/simulate")
def simulate(payload: PricingSimulationRequest, request: Request):
    try:
        return request.app.state.model_service.simulate(
            payload.product_id, payload.store_id, payload.unit_cost, payload.max_change_pct
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
