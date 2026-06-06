import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { AlertTriangle, CheckCircle, Clock, Zap } from 'lucide-react'
import { incidentsApi, Incident } from '../api/client'
import { SeverityBadge, StatusBadge } from '../components/Badges'
import { formatDistanceToNow } from 'date-fns'

const SEV_COLORS: Record<string, string> = {
  CRITICAL: '#dc2626', HIGH: '#ea580c', MEDIUM: '#d97706', LOW: '#10b981'
}

export default function Dashboard() {
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    incidentsApi.list().then(d => { setIncidents(d); setLoading(false) }).catch(() => setLoading(false))
  }, [])

  const total = incidents.length
  const open = incidents.filter(i => i.status === 'OPEN').length
  const investigating = incidents.filter(i => i.status === 'INVESTIGATING').length
  const critical = incidents.filter(i => i.severity === 'CRITICAL').length
  const resolved = incidents.filter(i => i.status === 'RESOLVED').length

  const sevData = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map(s => ({
    name: s, count: incidents.filter(i => i.severity === s).length
  }))

  const recent = incidents.slice(0, 8)

  return (
    <div className="animate-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Dashboard</h1>
          <p className="text-2 text-sm">AI-powered incident intelligence</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/incidents')}>
          <AlertTriangle size={14} /> View All Incidents
        </button>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <StatCard label="Total Incidents" value={total} icon={<AlertTriangle size={28} />} color="#6366f1" sub={`${investigating} investigating`} />
        <StatCard label="Open" value={open} icon={<Clock size={28} />} color="#f59e0b" sub="Awaiting triage" />
        <StatCard label="Critical" value={critical} icon={<Zap size={28} />} color="#dc2626" sub="Immediate action" />
        <StatCard label="Resolved" value={resolved} icon={<CheckCircle size={28} />} color="#10b981" sub="All time" />
      </div>

      <div className="grid-2">
        {/* Chart */}
        <div className="card">
          <div className="section-header">
            <span className="section-title">Severity Distribution</span>
            <span className="text-sm text-2">{total} total</span>
          </div>
          {total === 0 ? (
            <div className="empty"><div className="empty-icon">📊</div><p>No data yet</p></div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={sevData} barSize={36}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis hide />
                <Tooltip contentStyle={{ background: '#0e0e1a', border: '1px solid #1e1e3f', borderRadius: 8, fontSize: 12 }} cursor={{ fill: 'rgba(99,102,241,0.08)' }} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {sevData.map(e => <Cell key={e.name} fill={SEV_COLORS[e.name]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Status breakdown */}
        <div className="card">
          <div className="section-header">
            <span className="section-title">Status Breakdown</span>
          </div>
          {[
            { label: 'Open', count: open, color: '#6366f1' },
            { label: 'Investigating', count: investigating, color: '#f59e0b' },
            { label: 'Resolved', count: resolved, color: '#10b981' },
          ].map(({ label, count, color }) => (
            <div key={label} style={{ marginBottom: 14 }}>
              <div className="flex justify-between mb-2" style={{ marginBottom: 6 }}>
                <span className="text-sm text-2">{label}</span>
                <span className="text-sm" style={{ fontWeight: 600 }}>{count}</span>
              </div>
              <div style={{ height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${total ? (count / total) * 100 : 0}%`, background: color, borderRadius: 3, transition: 'width 0.6s ease' }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent incidents */}
      <div className="card" style={{ marginTop: 20 }}>
        <div className="section-header">
          <span className="section-title">Recent Incidents</span>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/incidents')}>View all →</button>
        </div>
        {loading ? (
          <div className="loading-row"><div className="spinner" /></div>
        ) : recent.length === 0 ? (
          <div className="empty"><div className="empty-icon">🎉</div><p>No incidents yet</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Title</th><th>Severity</th><th>Status</th><th>Created</th><th></th>
                </tr>
              </thead>
              <tbody>
                {recent.map(inc => (
                  <tr key={inc.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/incidents/${inc.id}`)}>
                    <td><span className="incident-id">#{inc.id}</span></td>
                    <td style={{ fontWeight: 500 }}>{inc.title}</td>
                    <td><SeverityBadge severity={inc.severity} /></td>
                    <td><StatusBadge status={inc.status} /></td>
                    <td className="text-2 text-sm">{formatDistanceToNow(new Date(inc.created_at), { addSuffix: true })}</td>
                    <td><button className="btn btn-ghost btn-sm" onClick={e => { e.stopPropagation(); navigate(`/incidents/${inc.id}`) }}>View →</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({ label, value, icon, color, sub }: { label: string; value: number; icon: React.ReactNode; color: string; sub: string }) {
  return (
    <div className="stat-card" style={{ '--glow-color': color } as React.CSSProperties}>
      <div style={{ position: 'absolute', top: 16, right: 16, color, opacity: 0.2 }}>{icon}</div>
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={{ color }}>{value}</div>
      <div className="stat-sub">{sub}</div>
    </div>
  )
}
