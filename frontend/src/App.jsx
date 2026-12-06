import { useCallback, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import { ErrorState, Loading } from "./components/UI.jsx";
import { API_BASE_URL, getDashboardData } from "./services/api.js";
import {
  AboutPage, DecisionsPage, EvaluationPage, ForecastPage, OverviewPage, SimulatorPage,
} from "./pages/Pages.jsx";

export default function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await getDashboardData());
    } catch (requestError) {
      setError(requestError?.response?.data?.detail || requestError.message || "Could not connect to the API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  const online = Boolean(data?.health?.status === "ok" && data?.info);

  return (
    <Layout online={online} refreshTime={data ? new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}>
      {loading && !data ? <Loading label="Connecting to the saved model and project data…" /> : null}
      {error && !data ? <ErrorState message={`${error} Check the configured API URL (${API_BASE_URL}) and retry.`} onRetry={load} /> : null}
      {data && <Routes>
        <Route path="/" element={<OverviewPage data={data} />} />
        <Route path="/forecast" element={<ForecastPage data={data} online={online} />} />
        <Route path="/simulator" element={<SimulatorPage data={data} online={online} />} />
        <Route path="/decisions" element={<DecisionsPage data={data} />} />
        <Route path="/evaluation" element={<EvaluationPage data={data} />} />
        <Route path="/about" element={<AboutPage data={data} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>}
      {error && data && <div className="inline-notice error-box"><span>{error}</span><button className="button button-outline" onClick={load}>Refresh</button></div>}
    </Layout>
  );
}
