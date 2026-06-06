import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Plus, Search, Filter } from 'lucide-react'
import { incidentsApi, Incident } from '../api/client'
import { SeverityBadge, StatusBadge } from '../components/Badges'
import { formatDistanceToNow } from 'date-fns'

export default function IncidentsList() {
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [filtered, setFiltered] = useState<Incident[]>([])
  const [loading, setLoading] = useState(true)
  
  // Search & Filter state
  const [search, setSearch] = useState('')
  const [sevFilter, setSevFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')

  // Create Modal state
  const [showModal, setShowModal] = useState(false)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [severity, setSeverity] = useState('HIGH')
  const [submitting, setSubmitting] = useState(false)

  const navigate = useNavigate()

  const fetchIncidents = () => {
    setLoading(true)
    incidentsApi.list()
      .then(d => {
        setIncidents(d)
        setFiltered(d)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }

  useEffect(() => {
    fetchIncidents()
  }, [])

  useEffect(() => {
    let result = incidents
    
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(i => 
        i.title.toLowerCase().includes(q) || 
        i.description.toLowerCase().includes(q) ||
        String(i.id).includes(q)
      )
    }

    if (sevFilter !== 'ALL') {
      result = result.filter(i => i.severity.toUpperCase() === sevFilter)
    }

    if (statusFilter !== 'ALL') {
      result = result.filter(i => i.status.toUpperCase() === statusFilter)
    }

    setFiltered(result)
  }, [search, sevFilter, statusFilter, incidents])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !desc.trim()) return
    setSubmitting(true)
    try {
      const newInc = await incidentsApi.create({ title, description: desc, severity })
      setTitle('')
      setDesc('')
      setSeverity('HIGH')
      setShowModal(false)
      fetchIncidents()
      navigate(`/incidents/${newInc.id}`)
    } catch (err) {
      console.error(err)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="animate-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Incidents</h1>
          <p className="text-2 text-sm">Review, track, and triage platform outages</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={16} /> Create Incident
        </button>
      </div>

      {/* Filters bar */}
      <div className="card mb-6 flex items-center justify-between" style={{ padding: '12px 20px', display: 'flex', flexWrap: 'wrap', gap: 16 }}>
        <div className="search-bar" style={{ minWidth: 280, flex: 1 }}>
          <Search size={16} className="search-bar-icon" />
          <input 
            type="text" 
            placeholder="Search title, description, or ID..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter size={14} className="text-2" />
            <select value={sevFilter} onChange={e => setSevFilter(e.target.value)}>
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>

          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="INVESTIGATING">Investigating</option>
            <option value="RESOLVED">Resolved</option>
          </select>
        </div>
      </div>

      {/* Incidents Table */}
      <div className="card">
        {loading ? (
          <div className="loading-row"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            <div className="empty-icon">📂</div>
            <p>No incidents found matching current filters.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Resolved</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(inc => (
                  <tr key={inc.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/incidents/${inc.id}`)}>
                    <td><span className="incident-id">#{inc.id}</span></td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{inc.title}</div>
                      <div className="text-2 text-sm" style={{ marginTop: 2, maxWidth: 380, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {inc.description}
                      </div>
                    </td>
                    <td><SeverityBadge severity={inc.severity} /></td>
                    <td><StatusBadge status={inc.status} /></td>
                    <td className="text-2 text-sm">
                      {formatDistanceToNow(new Date(inc.created_at), { addSuffix: true })}
                    </td>
                    <td className="text-2 text-sm">
                      {inc.resolved_at 
                        ? formatDistanceToNow(new Date(inc.resolved_at), { addSuffix: true }) 
                        : '—'
                      }
                    </td>
                    <td>
                      <button 
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => { e.stopPropagation(); navigate(`/incidents/${inc.id}`) }}
                      >
                        Investigate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2 className="modal-title">Create New Incident</h2>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="form-group">
                <label>Title</label>
                <input 
                  type="text" 
                  placeholder="e.g. Redis Out of Memory" 
                  value={title} 
                  onChange={e => setTitle(e.target.value)}
                  required 
                />
              </div>
              <div className="form-group">
                <label>Description / Details</label>
                <textarea 
                  placeholder="Describe the incident symptoms, errors, affected services..."
                  value={desc} 
                  onChange={e => setDesc(e.target.value)}
                  required 
                />
              </div>
              <div className="form-group">
                <label>Severity</label>
                <select value={severity} onChange={e => setSeverity(e.target.value)}>
                  <option value="CRITICAL">Critical</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
