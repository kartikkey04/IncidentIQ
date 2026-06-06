import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { LayoutDashboard, AlertTriangle, Activity, Settings, Zap } from 'lucide-react'

export default function Layout() {
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main">
        <Topbar />
        <div className="page-content">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-icon">⚡</div>
        <div>
          <div className="logo-text">Incident<span>IQ</span></div>
          <div className="ai-badge">AI POWERED</div>
        </div>
      </div>
      <nav className="sidebar-nav">
        <div className="nav-section">Platform</div>
        <NavLink to="/" end className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
          <LayoutDashboard size={16} /> Dashboard
        </NavLink>
        <NavLink to="/incidents" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
          <AlertTriangle size={16} /> Incidents
        </NavLink>
        <div className="nav-section" style={{ marginTop: 8 }}>AI Engine</div>
        <div className="nav-item" style={{ opacity: 0.5, cursor: 'not-allowed' }}>
          <Zap size={16} /> RCA Agents
        </div>
        <div className="nav-item" style={{ opacity: 0.5, cursor: 'not-allowed' }}>
          <Activity size={16} /> Analytics
        </div>
        <div className="nav-item" style={{ opacity: 0.5, cursor: 'not-allowed' }}>
          <Settings size={16} /> Settings
        </div>
      </nav>
      <div className="sidebar-footer">
        <div className="flex items-center gap-2">
          <div className="status-dot" />
          <span className="text-sm text-2">API Connected</span>
        </div>
      </div>
    </aside>
  )
}

function Topbar() {
  const navigate = useNavigate()
  return (
    <div className="topbar">
      <div className="topbar-title">IncidentIQ</div>
      <div className="topbar-right">
        <span className="dot-live">Live</span>
        <button className="btn btn-primary btn-sm" onClick={() => navigate('/incidents')}>
          + New Incident
        </button>
      </div>
    </div>
  )
}
