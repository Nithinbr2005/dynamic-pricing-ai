import { useEffect, useMemo, useState } from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Pie, PieChart,
  ReferenceArea, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, BadgeDollarSign, Boxes,
  CheckCircle2, CircleHelp, Database, Gauge, Info, Layers3, RefreshCw, ShieldAlert,
} from "lucide-react";
import {
  apiError, EmptyState, ErrorState, formatMoney, Loading, MetricCard,
  PageHeading, Panel, WarningBadge,
} from "../components/UI.jsx";
import {
  ProductCatalogCard, ProductIdentity, ProductSelector,
} from "../components/ProductMedia.jsx";
import { PRODUCT_CATALOG, getProduct } from "../data/productCatalog.js";
import { getFeatureDefaults, predictSales, simulatePricing } from "../services/api.js";

const CHART_GREEN = "#00E676";
const CHART_RED = "#FF3030";
const GRID = "#303030";
const TICK = "#777777";
const tooltipStyle = { background: "#111111", border: "1px solid #303030", borderRadius: 10, color: "#fff" };
const currency = (value) => formatMoney(value);

function ProductStoreSelects({ data, product, store, onProduct, onStore }) {
  const combinations = data.info.available_combinations;
  const products = [...new Set(combinations.map((row) => row.product_id))];
  const stores = [...new Set(combinations.filter((row) => row.product_id === product).map((row) => row.store_id))];
  return <div className="form-grid two">
    <label className="field"><span>PRODUCT · DEMO CATALOG</span>
      <ProductSelector productIds={products} selectedId={product} onChange={onProduct} />
    </label>
    <label className="field"><span>STORE ID</span><select value={store} onChange={(event) => onStore(event.target.value)}>
      {stores.map((id) => <option key={id}>{id}</option>)}
    </select></label>
  </div>;
}

export function OverviewPage({ data }) {
  const { info, recommendations, summary } = data;
  const recs = recommendations.records;
  const reviewCount = summary.decision_counts.REVIEW_REQUIRED || 0;
  const priceDeltaData = recs.map((row) => ({
    pair: `${row.product_id} / ${row.store_id}`,
    delta: Number(row.simulated_price) - Number(row.current_price),
  }));
  const priceData = recs.map((row) => ({
    pair: `${row.product_id}/${row.store_id}`,
    latestObserved: Number(row.current_price),
    hypothetical: Number(row.simulated_price),
  }));
  const decisionData = Object.entries(summary.decision_counts).map(([name, value]) => ({ name, value }));
  const warningData = Object.entries(summary.warning_counts).map(([name, value]) => ({ name, value }));
  const productPairCounts = new Map();
  for (const pair of info.available_combinations) {
    productPairCounts.set(pair.product_id, (productPairCounts.get(pair.product_id) || 0) + 1);
  }
  const productsInData = PRODUCT_CATALOG.filter((product) => productPairCounts.has(product.id));
  return <>
    <PageHeading eyebrow="PORTFOLIO OVERVIEW" title="Pricing intelligence, at a glance"
      description="Observed-sales forecasting and transparent, hypothetical scenario analysis."
      action={<span className="period-chip"><span className="live-dot" /> SAVED MODEL · LIVE DATA</span>} />
    <div className="metric-grid four">
      <MetricCard label="PRODUCT–STORE PAIRS" value={info.data_summary.product_store_combinations} detail={`${info.data_summary.products} products across ${info.data_summary.stores} stores`} icon={Boxes} />
      <MetricCard label="REVIEW REQUIRED" value={reviewCount} detail="No prices are pre-approved" icon={ShieldAlert} tone="red" />
      <MetricCard label="MODEL R²" value={info.reported_metrics.r2.toFixed(4)} detail="Chronological held-out test" icon={Gauge} tone="green" />
      <MetricCard label="TEST MAE" value={`${info.reported_metrics.mae.toFixed(4)} units`} detail="Mean absolute error" icon={Activity} />
    </div>
    <div className="metric-grid four compact-grid">
      <MetricCard label="PRODUCTS" value={info.data_summary.products} icon={Layers3} />
      <MetricCard label="STORES" value={info.data_summary.stores} icon={Database} />
      <MetricCard label="TEST RMSE" value={info.reported_metrics.rmse.toFixed(4)} icon={Activity} />
      <MetricCard label="TEST WAPE" value={`${info.reported_metrics.wape_percent.toFixed(2)}%`} detail="Error metric · not model accuracy" icon={CircleHelp} />
    </div>
    <div className="notice red-notice"><AlertTriangle size={17} /><div><strong>All {reviewCount} saved decisions require review.</strong>
      <span>Price-response reliability and upper-boundary warnings apply across the report. One combination is loss-flagged. Do not treat simulated outcomes as actual business results.</span></div></div>
    <div className="chart-grid two">
      <Panel title="Saved hypothetical price change" subtitle="Candidate minus latest observed price · not a profit estimate" action={<span className="chart-legend"><i className="red-dot" /> Hypothetical price change</span>}>
        <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={priceDeltaData} margin={{ top: 8, right: 12, bottom: 30, left: 6 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="3 5" vertical={false} />
          <XAxis dataKey="pair" tick={{ fill: TICK, fontSize: 9 }} angle={-35} textAnchor="end" interval={0} axisLine={{ stroke: GRID }} tickLine={false} />
          <YAxis tick={{ fill: TICK, fontSize: 10 }} tickFormatter={currency} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} formatter={(value) => [currency(value), "Candidate − latest observed"]} />
          <Bar dataKey="delta" name="Hypothetical price change" fill={CHART_RED} radius={[4, 4, 0, 0]} />
        </BarChart></ResponsiveContainer></div>
      </Panel>
      <Panel title="Latest observed vs hypothetical price" subtitle="Last historical price compared with saved candidate">
        <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><LineChart data={priceData} margin={{ top: 10, right: 16, bottom: 30, left: 5 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="3 5" vertical={false} />
          <XAxis dataKey="pair" tick={{ fill: TICK, fontSize: 9 }} angle={-35} textAnchor="end" interval={0} axisLine={{ stroke: GRID }} tickLine={false} />
          <YAxis tick={{ fill: TICK, fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [currency(value), name === "latestObserved" ? "Latest observed historical price" : "Saved hypothetical candidate"]} />
          <Legend wrapperStyle={{ color: "#B3B3B3", fontSize: 11 }} />
          <Line type="monotone" dataKey="latestObserved" name="Latest observed historical price" stroke={CHART_GREEN} strokeWidth={2} dot={{ r: 3 }} />
          <Line type="monotone" dataKey="hypothetical" name="Saved hypothetical candidate" stroke={CHART_RED} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3 }} />
        </LineChart></ResponsiveContainer></div>
      </Panel>
      <Panel title="Decision status" subtitle="Existing recommendation report">
        <div className="chart-area short-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={decisionData} layout="vertical" margin={{ left: 14, right: 20 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="3 5" horizontal={false} />
          <XAxis type="number" tick={{ fill: TICK, fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={150} tick={{ fill: "#B3B3B3", fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="value" fill={CHART_RED} radius={[0, 5, 5, 0]} />
        </BarChart></ResponsiveContainer></div>
      </Panel>
      <Panel title="Warning distribution" subtitle="Counts from saved pricing decisions">
        <div className="chart-area short-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={warningData} layout="vertical" margin={{ left: 14, right: 20 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="3 5" horizontal={false} />
          <XAxis type="number" tick={{ fill: TICK, fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={210} tick={{ fill: "#B3B3B3", fontSize: 9 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="value" fill={CHART_RED} radius={[0, 5, 5, 0]} />
        </BarChart></ResponsiveContainer></div>
      </Panel>
    </div>
    <div className="notice neutral-notice"><Info size={16} /><span>Saved cost-dependent profit figures are withheld because the report does not contain verified product-specific unit costs. Enter a cost in the simulator to calculate hypothetical profit.</span></div>
    <Panel title="Product portfolio" subtitle="Demo catalog labels and category photos · source product IDs remain unchanged"
      action={<span className="neutral-chip">ILLUSTRATIVE METADATA</span>}>
      <div className="product-catalog-grid">{productsInData.map((product) => (
        <ProductCatalogCard key={product.id} productId={product.id}
          detail={`${productPairCounts.get(product.id)} observed store ${productPairCounts.get(product.id) === 1 ? "pair" : "pairs"}`} />
      ))}</div>
    </Panel>
    <Panel title="Saved pricing recommendation cards" subtitle="Actual report rows · simulated values · review required">
      <div className="recommendation-card-grid">{recs.map((row) => {
        const product = getProduct(row.product_id);
        return <article className="recommendation-card" key={`${row.product_id}-${row.store_id}`}>
          <div className="recommendation-card-top">
            <ProductIdentity productId={row.product_id} size="small" />
            <WarningBadge>{row.decision}</WarningBadge>
          </div>
          <div className="recommendation-card-store">STORE ID · {row.store_id}</div>
          <div className="recommendation-card-values">
            <div><span>LATEST OBSERVED PRICE</span><strong>{currency(row.current_price)}</strong></div>
            <div><span>HYPOTHETICAL CANDIDATE PRICE</span><strong>{currency(row.simulated_price)}</strong></div>
          </div>
          <div className="recommendation-card-warnings">{row.warnings.map((warning) => <WarningBadge key={warning}>{warning}</WarningBadge>)}</div>
          <small className="recommendation-card-disclaimer">{product.name} is a demo catalog label. The candidate price is hypothetical; saved profit is withheld.</small>
        </article>;
      })}</div>
      <div className="table-footnote">Saved profit figures are withheld until a product-specific unit cost is provided in a new simulation.</div>
    </Panel>
  </>;
}

export function ForecastPage({ data, online }) {
  const pairs = data.info.available_combinations;
  const [product, setProduct] = useState(pairs[0]?.product_id || "");
  const [store, setStore] = useState(pairs[0]?.store_id || "");
  const [features, setFeatures] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [source, setSource] = useState("");

  useEffect(() => {
    let active = true;
    setFeatures(null);
    setResult(null);
    setLoadError("");
    getFeatureDefaults(product, store).then((response) => {
      if (active) { setFeatures(response.features); setSource(response.source); }
    }).catch((requestError) => { if (active) setLoadError(apiError(requestError)); });
    return () => { active = false; };
  }, [product, store]);

  const setField = (name, value) => setFeatures((old) => ({ ...old, [name]: value }));
  const categories = data.info.categories;
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true); setError(""); setResult(null);
    try { setResult(await predictSales(features)); } catch (requestError) { setError(apiError(requestError)); }
    finally { setBusy(false); }
  };
  return <>
    <PageHeading eyebrow="OBSERVED-SALES MODEL" title="Sales forecasting"
      description="Generate a daily units-sold estimate from the saved model using the complete configured feature set." />
    {!online && <div className="notice red-notice"><AlertTriangle size={17} /><span>The backend is offline. Forecasting is unavailable until the saved model service is connected.</span></div>}
    <div className="forecast-layout">
      <Panel title="Configure model inputs" subtitle="Historical lags are sourced from the selected product-store history; review and edit before running.">
        {loadError ? <ErrorState message={loadError} /> : !features ? <Loading label="Loading observed feature history…" /> : <form onSubmit={submit}>
          <ProductStoreSelects data={data} product={product} store={store}
            onProduct={(value) => { setProduct(value); const first = pairs.find((item) => item.product_id === value); if (first) setStore(first.store_id); }}
            onStore={setStore} />
          <div className="form-divider"><span>ALL 17 CONFIGURED FEATURES</span><span>{source}</span></div>
          <div className="feature-grid">{data.info.feature_columns.map((name) => {
            const categorical = data.info.categorical_features.includes(name);
            return <label className="field" key={name}><span>{name.replaceAll("_", " ").toUpperCase()}</span>
              {categorical ? <select value={features[name]} onChange={(event) => setField(name, event.target.value)}>
                {(categories[name] || []).map((value) => <option key={value} value={value}>{value}</option>)}
              </select> : <input type="number" step={["month", "day_of_week", "is_weekend", "promotion"].includes(name) ? "1" : "any"}
                min={["price", "competitor_pricing", "sales_lag_1", "sales_lag_7", "sales_lag_14", "sales_rolling_mean_7", "sales_rolling_mean_14", "sales_rolling_std_7"].includes(name) ? "0" : undefined}
                value={features[name]} onChange={(event) => setField(name, event.target.value)} required />}
            </label>;
          })}</div>
          <div className="form-actions"><span className="muted-copy">Prediction target: units sold per day · no automatic pricing action</span>
            <button type="submit" className="button button-primary" disabled={busy || !online}>{busy ? <><span className="button-spinner" /> Predicting…</> : <><Activity size={16} /> Generate forecast</>}</button></div>
          {error && <div className="inline-error"><AlertTriangle size={15} />{error}</div>}
        </form>}
      </Panel>
      <div className="forecast-result-column">
        <Panel title="Forecast result" subtitle="Predicted observed daily units sold">
          {result ? <div className="prediction-result">
            <div className="result-label"><span className="green-dot" /> MODEL OUTPUT</div>
            <div className="prediction-number">{Number(result.prediction).toFixed(2)}<small>units/day</small></div>
            <ProductIdentity productId={result.product_id} storeId={result.store_id}
              size="large" className="forecast-result-identity" />
            <div className="result-foot"><CheckCircle2 size={15} /> Generated with the saved XGBoost pipeline</div>
          </div> : <EmptyState title="No forecast generated">Complete the feature inputs and run the model to view a prediction.</EmptyState>}
        </Panel>
        <Panel title="How to interpret this" subtitle="A model estimate, not guaranteed demand">
          <div className="explain-list">
            <div><span className="explain-icon green-icon"><Activity size={16} /></span><p><strong>Regression output</strong><small>Estimated observed units sold for one day, based on provided values.</small></p></div>
            <div><span className="explain-icon red-icon"><AlertTriangle size={16} /></span><p><strong>Not a causal estimate</strong><small>Changing price in the inputs does not establish that price caused the predicted change.</small></p></div>
            <div><span className="explain-icon"><Database size={16} /></span><p><strong>Historical features</strong><small>Lag and rolling inputs are derived from prior records for this product-store pair and may be edited.</small></p></div>
          </div>
        </Panel>
        {result && <Panel title="Inputs sent to model" subtitle="Feature values in the exact configured pipeline order">
          <div className="input-summary">{Object.entries(features).map(([key, value]) => <div key={key}><span>{key}</span><b>{String(value)}</b></div>)}</div>
        </Panel>}
      </div>
    </div>
  </>;
}

export function SimulatorPage({ data, online }) {
  const records = data.recommendations.records;
  const initial = records[0] || {};
  const [product, setProduct] = useState(initial.product_id || "");
  const [store, setStore] = useState(initial.store_id || "");
  const [cost, setCost] = useState("");
  const [changePct, setChangePct] = useState("10");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const selected = records.find((row) => row.product_id === product && row.store_id === store);
  const run = async (event) => {
    event.preventDefault();
    setLoading(true); setError("");
    try {
      const payload = { product_id: product, store_id: store, max_change_pct: Number(changePct) };
      if (cost.trim()) payload.unit_cost = Number(cost);
      setResult(await simulatePricing(payload));
    } catch (requestError) { setError(apiError(requestError)); }
    finally { setLoading(false); }
  };
  return <>
    <PageHeading eyebrow="WHAT-IF ANALYSIS" title="Pricing simulator"
      description="Explore model-based candidate-price scenarios. No candidate is an approved recommendation." />
    <div className="notice red-notice"><AlertTriangle size={18} /><div><strong>Hypothetical simulation · review required</strong><span>Historical observational predictions do not prove causal price effects. No candidate is validated, approved, or automatically applied.</span></div></div>
    <div className="simulator-layout">
      <Panel title="Scenario controls" subtitle="Candidate range is centered on the latest observed price">
        <form className="sim-form" onSubmit={run}>
          <ProductStoreSelects data={{ ...data, info: { ...data.info, available_combinations: records } }}
            product={product} store={store}
            onProduct={(value) => { setProduct(value); const first = records.find((row) => row.product_id === value); if (first) setStore(first.store_id); }}
            onStore={setStore} />
          <label className="field"><span>UNIT COST · OPTIONAL</span>
            <div className="input-with-prefix"><b>$</b><input type="number" min="0.01" step="0.01" value={cost} onChange={(event) => setCost(event.target.value)} /></div>
            <small>Enter a product-specific cost to calculate hypothetical simulated profit. Leave blank for predicted sales and revenue only.</small>
          </label>
          <label className="field slider-field"><span>MAXIMUM PRICE CHANGE <b>{changePct}%</b></span>
            <input type="range" min="1" max="30" step="1" value={changePct} onChange={(event) => setChangePct(event.target.value)} />
            <div className="range-labels"><span>±1%</span><span>±30%</span></div>
          </label>
          {selected && <div className="current-price-card">
            <ProductIdentity productId={product} storeId={store} size="small" />
            <span>CURRENT PRICE BASELINE · LATEST OBSERVED</span><strong>{currency(selected.current_price)}</strong>
            <small>Historical observation used as the scenario baseline; not a verified live price.</small>
            <span>REPORT CANDIDATE · HYPOTHETICAL</span><strong>{currency(selected.simulated_price)}</strong>
          </div>}
          {selected?.warnings.includes("UPPER_BOUNDARY_WARNING") && <div className="notice red-notice compact-notice">
            <AlertTriangle size={16} /><span>The saved report candidate is at a tested price boundary, not a validated optimal price.</span>
          </div>}
          <button type="submit" className="button button-primary full-button" disabled={loading || !online}>
            {loading ? <><span className="button-spinner" /> Simulating…</> : <><RefreshCw size={15} /> Run hypothetical simulation</>}
          </button>
          {error && <div className="inline-error"><AlertTriangle size={15} />{error}</div>}
        </form>
      </Panel>
      <div className="sim-results">
        {!result ? <Panel title="Simulation output" subtitle="Run a what-if scenario to see model estimates">
          <EmptyState title="No simulation yet">Select a product-store pair and generate candidate scenarios. Unit cost is optional; without it, profit is not calculated.</EmptyState>
        </Panel> : <>
          <div className="metric-grid three">
            <MetricCard label="CURRENT PRICE BASELINE" value={currency(result.current_price)} detail={`${getProduct(product).name} · ${product} · ${store} · latest observed`} icon={BadgeDollarSign} />
            <MetricCard label="HISTORICAL PRICE RANGE" value={`${currency(result.historical_price_range.min)} – ${currency(result.historical_price_range.max)}`} detail="Observed prices for this product-store pair" icon={Activity} />
            <MetricCard label="UNIT COST" value={result.unit_cost_is_user_supplied ? currency(result.unit_cost) : "Not provided"} detail={result.unit_cost_is_user_supplied ? "User-entered for this simulation" : "Profit is not calculated"} icon={CircleHelp} />
          </div>
          {!result.unit_cost_is_user_supplied && <div className="notice neutral-notice"><Info size={16} /><span>Unit cost was not provided. Predicted units sold and simulated revenue are shown; simulated profit was not calculated.</span></div>}
          <Panel title="Hypothetical price vs predicted sales" subtitle="Historical range shaded green · current baseline marked red · model predictions are not causal estimates">
            <div className="chart-area sim-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={result.scenarios} margin={{ top: 12, right: 18, bottom: 8, left: 4 }}>
              <CartesianGrid stroke={GRID} strokeDasharray="3 5" vertical={false} />
              <ReferenceArea x1={result.historical_price_range.min} x2={result.historical_price_range.max} fill={CHART_GREEN} fillOpacity={0.08} strokeOpacity={0} />
              <ReferenceLine x={result.current_price} stroke={CHART_RED} strokeDasharray="4 4" />
              <XAxis type="number" dataKey="candidate_price" domain={["auto", "auto"]} tick={{ fill: TICK, fontSize: 10 }} tickFormatter={(value) => currency(value)} axisLine={{ stroke: GRID }} tickLine={false} />
              <YAxis tick={{ fill: TICK, fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={(value) => `Hypothetical candidate: ${currency(value)}`} formatter={(value, name) => [Number(value).toFixed(2), name]} />
              <Legend wrapperStyle={{ color: "#B3B3B3", fontSize: 11 }} />
              <Line type="monotone" dataKey="predicted_units_sold" name="Predicted units sold" stroke={CHART_GREEN} strokeWidth={2.5} dot={{ fill: CHART_GREEN, r: 4 }} />
            </LineChart></ResponsiveContainer></div>
            <div className="table-scroll"><table><thead><tr><th>HYPOTHETICAL CANDIDATE PRICE</th><th>PREDICTED UNITS SOLD</th><th>SIMULATED REVENUE</th><th>SIMULATED PROFIT</th><th>WARNINGS</th></tr></thead>
              <tbody>{result.scenarios.map((scenario) => <tr key={scenario.candidate_price}>
                <td>{currency(scenario.candidate_price)}</td><td>{scenario.predicted_units_sold.toFixed(2)}</td>
                <td>{currency(scenario.simulated_revenue)}</td><td className={scenario.simulated_profit !== null && scenario.simulated_profit < 0 ? "negative" : ""}>{scenario.simulated_profit === null ? "Not calculated" : currency(scenario.simulated_profit)}</td>
                <td className="badge-cell">{scenario.warnings.map((warning) => <WarningBadge key={warning}>{warning}</WarningBadge>)}</td>
              </tr>)}</tbody></table></div>
          </Panel>
          <Panel title="Price-response context" subtitle="Descriptive history, not causal evidence">
            <div className="correlation-row"><div><span>HISTORICAL PRICE / SALES CORRELATION</span><strong>{result.price_response_correlation ?? "Unavailable"}</strong></div>
              <div className="correlation-note">{result.correlation_interpretation}</div></div>
            {result.existing_decision_warnings.includes("UPPER_BOUNDARY_WARNING") && <div className="notice red-notice compact-notice">
              <AlertTriangle size={16} /><span>{result.boundary_interpretation} This saved decision remains review-required.</span>
            </div>}
            <p className="sim-disclaimer">{result.disclaimer}</p>
            <span className="table-sub">EXISTING SAVED-DECISION WARNINGS</span>
            <div className="badge-row">{result.existing_decision_warnings.map((warning) => <WarningBadge key={warning}>{warning}</WarningBadge>)}</div>
          </Panel>
        </>}
      </div>
    </div>
  </>;
}

export function DecisionsPage({ data }) {
  const records = data.recommendations.records;
  const [productFilter, setProductFilter] = useState("ALL");
  const [storeFilter, setStoreFilter] = useState("ALL");
  const [decisionFilter, setDecisionFilter] = useState("ALL");
  const [warningFilter, setWarningFilter] = useState("ALL");
  const filtered = records.filter((row) =>
    (productFilter === "ALL" || row.product_id === productFilter)
    && (storeFilter === "ALL" || row.store_id === storeFilter)
    && (decisionFilter === "ALL" || row.decision === decisionFilter)
    && (warningFilter === "ALL" || row.warnings.includes(warningFilter)),
  );
  const products = [...new Set(records.map((row) => row.product_id))].sort();
  const stores = [...new Set(records.map((row) => row.store_id))].sort();
  const decisions = [...new Set(records.map((row) => row.decision))];
  const warnings = [...new Set(records.flatMap((row) => row.warnings))].sort();
  return <>
    <PageHeading eyebrow="RECOMMENDATION REVIEW" title="Decision intelligence"
      description="The saved 12 product-store scenarios remain review-required; no price change is approved." />
    <div className="notice red-notice"><AlertTriangle size={18} /><div><strong>Review required on every listed combination.</strong><span>The stored action is preserved exactly. P0008/S001 carries an additional simulated loss warning.</span></div></div>
    <Panel title="Saved pricing decisions" subtitle={`${filtered.length} of ${records.length} saved combinations · source: pricing_recommendations.csv`}
      action={<span className="neutral-chip">SOURCE DATA · SAVED REPORT</span>}>
      <div className="filter-row">
        <label className="field"><span>PRODUCT</span><select value={productFilter} onChange={(event) => setProductFilter(event.target.value)}><option>ALL</option>{products.map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="field"><span>STORE</span><select value={storeFilter} onChange={(event) => setStoreFilter(event.target.value)}><option>ALL</option>{stores.map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="field"><span>DECISION</span><select value={decisionFilter} onChange={(event) => setDecisionFilter(event.target.value)}><option>ALL</option>{decisions.map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="field"><span>WARNING</span><select value={warningFilter} onChange={(event) => setWarningFilter(event.target.value)}><option>ALL</option>{warnings.map((v) => <option key={v}>{v}</option>)}</select></label>
      </div>
      <div className="table-scroll"><table><thead><tr><th>PRODUCT / STORE</th><th>LATEST OBSERVED PRICE</th><th>HYPOTHETICAL CANDIDATE PRICE</th><th>DECISION</th><th>SAVED ACTION</th><th>WARNINGS</th></tr></thead>
        <tbody>{filtered.map((row) => <tr className={row.product_id === "P0008" && row.store_id === "S001" ? "loss-row" : ""} key={`${row.product_id}-${row.store_id}`}>
          <td><ProductIdentity productId={row.product_id} storeId={row.store_id} size="small" /></td>
        <td>{currency(row.current_price)}<small className="table-sub">Latest historical observation</small></td><td>{currency(row.simulated_price)}<small className="table-sub">Hypothetical only</small></td>
          <td><WarningBadge>{row.decision}</WarningBadge></td>
          <td><span className="action-text">{row.action === "REVIEW_LOSS" ? <ArrowDownRight size={14} /> : <CheckCircle2 size={14} />}{row.action}</span></td>
          <td className="badge-cell">{row.warnings.map((warning) => <WarningBadge key={warning}>{warning}</WarningBadge>)}</td>
        </tr>)}</tbody></table>
        {!filtered.length && <EmptyState title="No matching decisions">Adjust or clear the selected filters.</EmptyState>}
      </div>
      <div className="table-footnote">Cost-dependent profit figures from the saved report are withheld; use the simulator with a product-specific unit cost.</div>
    </Panel>
  </>;
}

export function EvaluationPage({ data }) {
  const metrics = data.info.reported_metrics;
  return <>
    <PageHeading eyebrow="REGRESSION PERFORMANCE" title="Model evaluation"
      description="Reported chronological test-set metrics for the saved XGBoost regression pipeline." />
    <div className="metric-grid four">
      <MetricCard label="MAE" value={metrics.mae.toFixed(4)} detail="Mean absolute error · units/day" icon={Activity} />
      <MetricCard label="RMSE" value={metrics.rmse.toFixed(4)} detail="Root mean squared error" icon={Activity} />
      <MetricCard label="R²" value={metrics.r2.toFixed(4)} detail="Variation explained ≠ accuracy" icon={Gauge} tone="green" />
      <MetricCard label="WAPE" value={`${metrics.wape_percent.toFixed(2)}%`} detail="Weighted absolute percentage error" icon={CircleHelp} tone="red" />
    </div>
    <div className="notice neutral-notice"><Info size={17} /><span>R² = {metrics.r2.toFixed(4)} means the model explains about {(metrics.r2 * 100).toFixed(2)}% of variation in the held-out test data. It does <strong>not</strong> mean {(metrics.r2 * 100).toFixed(2)}% prediction accuracy.</span></div>
    <div className="evaluation-layout">
      <Panel title="Actual vs predicted" subtitle="Genuine test predictions are not present as saved artifacts">
        <EmptyState title="Evaluation chart unavailable">{data.info.evaluation_artifacts_message}</EmptyState>
      </Panel>
      <Panel title="Residual distribution" subtitle="No held-out residuals available">
        <EmptyState title="Residuals unavailable">No actual test prediction/residual artifact was found in the project assets. No substitute or synthetic chart is shown.</EmptyState>
      </Panel>
    </div>
    <Panel title="Reading the metrics" subtitle="Regression errors are reported in the units of the target">
      <div className="explain-list horizontal-explain">
        <div><span className="explain-icon"><Activity size={16} /></span><p><strong>MAE · {metrics.mae.toFixed(4)}</strong><small>Average absolute prediction error in units sold.</small></p></div>
        <div><span className="explain-icon red-icon"><ArrowUpRight size={16} /></span><p><strong>RMSE · {metrics.rmse.toFixed(4)}</strong><small>Penalizes larger residuals more strongly than MAE.</small></p></div>
        <div><span className="explain-icon green-icon"><Gauge size={16} /></span><p><strong>R² · {metrics.r2.toFixed(4)}</strong><small>Proportion of target variation explained on the test split.</small></p></div>
        <div><span className="explain-icon red-icon"><CircleHelp size={16} /></span><p><strong>WAPE · {metrics.wape_percent.toFixed(2)}%</strong><small>Weighted error ratio; not classification accuracy.</small></p></div>
      </div>
    </Panel>
    <Panel title="Model limitations" subtitle="Interpret results in the context of observed data">
      <div className="limitation-grid"><div><AlertTriangle size={17} /><span>Observed sales are not latent demand</span></div><div><AlertTriangle size={17} /><span>Historical price associations are not causal effects</span></div><div><AlertTriangle size={17} /><span>No saved per-product test metrics</span></div></div>
    </Panel>
  </>;
}

export function AboutPage({ data }) {
  const info = data.info;
  return <>
    <PageHeading eyebrow="MODEL & METHODOLOGY" title="About Dynamic Pricing AI"
      description="A portfolio project for transparent forecasting and cautious pricing scenario analysis." />
    <div className="about-hero">
      <div className="about-symbol"><Activity size={25} /></div><div><div className="eyebrow">MACHINE LEARNING SYSTEM</div>
        <h2>Forecast what was observed.<br /><span>Simulate what might happen.</span></h2>
        <p>This application serves an existing trained XGBoost regression pipeline and preserves a clear boundary between prediction and causal pricing decisions.</p></div>
      <div className="about-hero-stat"><strong>{info.data_summary.records.toLocaleString()}</strong><span>ORIGINAL RETAIL RECORDS</span></div>
    </div>
    <div className="about-grid">
      <Panel title="Dataset" subtitle="Filtered electronics retail observations">
        <div className="fact-list">
          <div><span>Source records</span><strong>{info.data_summary.records.toLocaleString()}</strong></div>
          <div><span>Unique products</span><strong>{info.data_summary.products}</strong></div>
          <div><span>Stores</span><strong>{info.data_summary.stores}</strong></div>
          <div><span>Observed product-store pairs</span><strong>{info.data_summary.product_store_combinations}</strong></div>
          <div><span>Observation period</span><strong>{info.data_summary.date_start} — {info.data_summary.date_end}</strong></div>
          <div><span>Prediction target</span><strong>Units sold per day</strong></div>
        </div>
      </Panel>
      <Panel title="Model and feature engineering" subtitle="Saved pipeline · no retraining at runtime">
        <div className="about-paragraph"><p>The saved scikit-learn/XGBoost regression pipeline predicts observed daily units sold. Its exact feature order and types are loaded from the active model configuration.</p>
          <p>Inputs include product/store identifiers, price and discount context, calendar attributes, promotions, weather and seasonality, and historical sales lags and rolling statistics.</p>
          <p>Lag and rolling features are computed by product-store pair from prior dated observations; forecast forms expose all 17 configured features for explicit review.</p></div>
        <div className="feature-tags">{info.feature_columns.map((feature) => <span key={feature}>{feature}</span>)}</div>
      </Panel>
      <Panel title="Model performance" subtitle="Chronological test split · reported metrics">
        <div className="about-metrics">
          <div><strong>{info.reported_metrics.mae.toFixed(4)}</strong><span>MAE</span></div>
          <div><strong>{info.reported_metrics.rmse.toFixed(4)}</strong><span>RMSE</span></div>
          <div><strong>{info.reported_metrics.r2.toFixed(4)}</strong><span>R²</span></div>
          <div><strong>{info.reported_metrics.wape_percent.toFixed(2)}%</strong><span>WAPE</span></div>
        </div>
        <p className="muted-copy">R² is the share of variation explained on the test split, not prediction accuracy. No classification metrics are used.</p>
      </Panel>
      <Panel title="Simulation methodology" subtitle="What-if scenarios, not automatic optimization">
        <div className="about-paragraph"><p>The pricing simulator changes the price feature across a user-selected candidate range and queries the saved model at each price. It always reports predicted observed units and simulated revenue. If a user supplies a product-specific unit cost, simulated profit is calculated as (candidate price − unit cost) × predicted units; without cost, profit is not calculated.</p>
          <p>All outputs remain hypothetical, preserve a <strong>HOLD_CURRENT_PRICE</strong> action and surface the original saved review warnings.</p></div>
        <div className="notice red-notice compact-notice"><AlertTriangle size={17} /><span>The saved report's cost-dependent profit values are withheld because its single cost assumption is unverified. Any boundary-selected candidate is not a validated optimum.</span></div>
      </Panel>
    </div>
    <Panel title="Known limitations" subtitle="Important scientific and operational safeguards">
      <div className="limitation-grid">
        <div><AlertTriangle size={17} /><span>Historical price–sales correlation does not prove that raising price causes sales to increase.</span></div>
        <div><AlertTriangle size={17} /><span>The model predicts observed sales, not latent demand or a causal treatment effect.</span></div>
        <div><AlertTriangle size={17} /><span>All 12 stored combinations are marked PRICE_RESPONSE_UNRELIABLE and UPPER_BOUNDARY_WARNING.</span></div>
        <div><AlertTriangle size={17} /><span>All saved decisions require review; P0008/S001 additionally has LOSS_WARNING.</span></div>
        <div><AlertTriangle size={17} /><span>No prices are approved or automatically applied by this application.</span></div>
        <div><AlertTriangle size={17} /><span>Saved test predictions and residuals were not supplied, so test charts are not fabricated.</span></div>
      </div>
    </Panel>
  </>;
}
