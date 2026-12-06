import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  Activity, BarChart3, CircleDollarSign, Cpu, Gauge, Info, Menu, X,
} from "lucide-react";
import { StatusPill } from "./UI.jsx";

const navItems = [
  { to: "/", label: "Overview", icon: Gauge, end: true },
  { to: "/forecast", label: "Sales Forecasting", icon: Activity },
  { to: "/simulator", label: "Pricing Simulator", icon: CircleDollarSign },
  { to: "/decisions", label: "Decision Intelligence", icon: BarChart3 },
  { to: "/evaluation", label: "Model Evaluation", icon: Cpu },
  { to: "/about", label: "About Model", icon: Info },
];

export default function Layout({ online, refreshTime, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="app-shell">
      <button className="mobile-menu" aria-label="Toggle navigation" onClick={() => setMobileOpen(!mobileOpen)}>
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>
      {mobileOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><span /><span /></div>
          <div><strong>Dynamic Pricing</strong><small>AI ANALYTICS</small></div>
        </div>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="side-nav">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={() => setMobileOpen(false)}
              className={({ isActive }) => `nav-link ${isActive ? "nav-active" : ""}`}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
              {label === "Decision Intelligence" && <span className="nav-alert" />}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="model-status-card">
            <div className="sidebar-label">PIPELINE STATUS</div>
            <StatusPill online={online} />
            <p>{online ? "Saved XGBoost pipeline ready" : "API connection unavailable"}</p>
          </div>
          <div className="sidebar-foot">APPLICATION <span>v1.0.0</span></div>
        </div>
      </aside>
      <main className="main-shell">
        <header className="topbar">
          <div className="crumb"><span>WORKSPACE</span><b>/</b><strong>Pricing Intelligence</strong></div>
          <div className="topbar-right">
            <span className="sync-label">{refreshTime ? `SYNCED ${refreshTime}` : "LIVE MODEL DATA"}</span>
            <StatusPill online={online} />
            <div className="avatar">DP</div>
          </div>
        </header>
        <div className="page-wrap">{children}</div>
        <footer className="app-footer">
          <span>Dynamic Pricing AI <b>·</b> Observed-sales forecasting</span>
          <span>WHAT-IF OUTPUTS ARE HYPOTHETICAL · NO PRICE IS AUTOMATICALLY APPLIED</span>
        </footer>
      </main>
    </div>
  );
}
