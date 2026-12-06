from fastapi import APIRouter, HTTPException, Request

from app.schemas import ModelInfoResponse, PredictionRequest, PredictionResponse

router = APIRouter(tags=["model"])


@router.get("/model/info", response_model=ModelInfoResponse)
def model_info(request: Request):
    return request.app.state.model_service.model_info()


@router.get("/model/features/{product_id}/{store_id}")
def model_features(product_id: str, store_id: str, request: Request):
    try:
        features = request.app.state.model_service.latest_features(product_id, store_id)
        return {"features": features, "source": "latest observed row with derived historical lags"}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/predict", response_model=PredictionResponse)
def predict(payload: PredictionRequest, request: Request):
    try:
        return request.app.state.model_service.predict(payload.features)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
