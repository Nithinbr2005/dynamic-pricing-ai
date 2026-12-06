import axios from "axios";

export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

export const getDashboardData = async () => {
  const [health, info, recommendations, summary] = await Promise.all([
    api.get("/health"),
    api.get("/model/info"),
    api.get("/pricing/recommendations"),
    api.get("/pricing/summary"),
  ]);
  return {
    health: health.data,
    info: info.data,
    recommendations: recommendations.data,
    summary: summary.data,
  };
};

export const getFeatureDefaults = async (productId, storeId) =>
  (await api.get(`/model/features/${encodeURIComponent(productId)}/${encodeURIComponent(storeId)}`)).data;

export const predictSales = async (features) =>
  (await api.post("/predict", { features })).data;

export const simulatePricing = async (payload) =>
  (await api.post("/pricing/simulate", payload)).data;

export default api;
