import { AlertTriangle, LoaderCircle } from "lucide-react";

export function Loading({ label = "Loading project data…" }) {
  return <div className="state-box"><LoaderCircle className="spin text-accent" size={19} />{label}</div>;
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state-box error-box">
      <AlertTriangle size={19} />
      <span>{message}</span>
      {onRetry && <button className="button button-outline" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function EmptyState({ title, children }) {
  return <div className="empty-state"><div className="empty-icon">—</div><strong>{title}</strong><p>{children}</p></div>;
}

export function StatusPill({ online }) {
  return <span className={`status-pill ${online ? "status-online" : "status-offline"}`}>
    <span className="status-dot" />{online ? "MODEL ONLINE" : "MODEL OFFLINE"}
  </span>;
}

export function MetricCard({ label, value, detail, icon: Icon, tone = "neutral" }) {
  return (
    <article className={`metric-card tone-${tone}`}>
      <div className="metric-top"><span>{label}</span>{Icon && <span className="metric-icon"><Icon size={17} /></span>}</div>
      <div className="metric-value">{value}</div>
      {detail && <div className="metric-detail">{detail}</div>}
    </article>
  );
}

export function WarningBadge({ children }) {
  return <span className="warning-badge"><AlertTriangle size={12} />{children}</span>;
}

export function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>
      {action && <div className="heading-action">{action}</div>}
    </div>
  );
}

export function Panel({ title, subtitle, action, children, className = "" }) {
  return <section className={`panel ${className}`}>
    {(title || action) && <div className="panel-heading">
      <div>{title && <h2>{title}</h2>}{subtitle && <p>{subtitle}</p>}</div>{action}
    </div>}
    {children}
  </section>;
}

export function formatMoney(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return Number(value).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
}

export function apiError(error) {
  return error?.response?.data?.detail || error?.message || "Unexpected request error.";
}
