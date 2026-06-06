import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { 
  ArrowLeft, Send, Sparkles, Search, MessageSquare, FileText, CheckCircle, Clock, 
  Terminal, ShieldAlert, FileUp, AlertTriangle, HelpCircle
} from 'lucide-react'
import { 
  incidentsApi, Incident, LogEntry, SearchResult, RCA, Postmortem, ChatResp 
} from '../api/client'
import { SeverityBadge, StatusBadge } from '../components/Badges'
import { formatDistanceToNow } from 'date-fns'

export default function IncidentDetail() {
  const { id } = useParams<{ id: string }>()
  const incidentId = Number(id)
  const navigate = useNavigate()

  // Core data
  const [incident, setIncident] = useState<Incident | null>(null)
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [loading, setLoading] = useState(true)

  // Sub-tabs: "LOGS" | "RCA" | "POSTMORTEM" | "CHAT"
  const [activeTab, setActiveTab] = useState<'LOGS' | 'RCA' | 'POSTMORTEM' | 'CHAT'>('LOGS')

  // Ingest logs state
  const [singleSource, setSingleSource] = useState('application')
  const [singleContent, setSingleContent] = useState('')
  const [bulkSource, setBulkSource] = useState('syslog')
  const [bulkContent, setBulkContent] = useState('')
  const [showBulkModal, setShowBulkModal] = useState(false)
  const [ingesting, setIngesting] = useState(false)

  // Log search & semantic search
  const [searchQuery, setSearchQuery] = useState('')
  const [semanticMode, setSemanticMode] = useState(false)
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [searching, setSearching] = useState(false)

  // AI states
  const [rca, setRca] = useState<RCA | null>(null)
  const [postmortem, setPostmortem] = useState<Postmortem | null>(null)
  const [generatingRca, setGeneratingRca] = useState(false)
  const [generatingPm, setGeneratingPm] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)

  // Chat states
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'ai'; text: string; sources?: string[] }[]>([])
  const [chatInput, setChatInput] = useState('')
  const [sendingChat, setSendingChat] = useState(false)

  const fetchData = async () => {
    try {
      const incData = await incidentsApi.get(incidentId)
      const logsData = await incidentsApi.getLogs(incidentId)
      setIncident(incData)
      setLogs(logsData)
      setLoading(false)
    } catch (err) {
      console.error(err)
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [incidentId])

  // Status handler
  const handleStatusChange = async (newStatus: string) => {
    if (!incident) return
    try {
      const updated = await incidentsApi.updateStatus(incidentId, newStatus)
      setIncident(updated)
    } catch (err) {
      console.error(err)
    }
  }

  // Single log submission
  const handleAddSingleLog = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!singleContent.trim()) return
    try {
      await incidentsApi.addLog(incidentId, singleSource, singleContent)
      setSingleContent('')
      fetchData()
    } catch (err) {
      console.error(err)
    }
  }

  // Bulk log submission
  const handleAddBulkLogs = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bulkContent.trim()) return
    setIngesting(true)
    try {
      await incidentsApi.bulkLogs(incidentId, bulkSource, bulkContent)
      setBulkContent('')
      setShowBulkModal(false)
      fetchData()
    } catch (err) {
      console.error(err)
    } finally {
      setIngesting(false)
    }
  }

  // Run normal filter or semantic search
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!searchQuery.trim()) {
      setSearchResults([])
      return
    }
    
    if (semanticMode) {
      setSearching(true)
      try {
        const res = await incidentsApi.search(incidentId, searchQuery)
        setSearchResults(res)
      } catch (err) {
        console.error(err)
      } finally {
        setSearching(false)
      }
    }
  }

  // Generate RCA
  const handleGenerateRca = async () => {
    setGeneratingRca(true)
    setAiError(null)
    try {
      const data = await incidentsApi.analyze(incidentId)
      setRca(data)
    } catch (err: any) {
      setAiError(err.response?.data?.detail || 'Failed to connect to AI server. Verify Ollama service.')
    } finally {
      setGeneratingRca(false)
    }
  }

  // Generate Postmortem
  const handleGeneratePostmortem = async () => {
    setGeneratingPm(true)
    setAiError(null)
    try {
      const data = await incidentsApi.postmortem(incidentId)
      setPostmortem(data)
    } catch (err: any) {
      setAiError(err.response?.data?.detail || 'Failed to generate postmortem report. Verify Ollama service.')
    } finally {
      setGeneratingPm(false)
    }
  }

  // Send Chat message
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!chatInput.trim()) return
    
    const userMsg = chatInput
    setChatInput('')
    setChatHistory(prev => [...prev, { role: 'user', text: userMsg }])
    setSendingChat(true)
    setAiError(null)

    try {
      const res = await incidentsApi.chat(incidentId, userMsg)
      setChatHistory(prev => [...prev, { 
        role: 'ai', 
        text: res.answer,
        sources: res.sources 
      }])
    } catch (err: any) {
      setAiError(err.response?.data?.detail || 'Ollama AI connection failed.')
      setChatHistory(prev => [...prev, { 
        role: 'ai', 
        text: 'Error generating response. Make sure Ollama contains the required model and is active.' 
      }])
    } finally {
      setSendingChat(false)
    }
  }

  if (loading) {
    return <div className="loading-row"><div className="spinner" /></div>
  }

  if (!incident) {
    return (
      <div className="empty">
        <div className="empty-icon">⚠️</div>
        <p>Incident not found.</p>
        <button className="btn btn-ghost mt-4" onClick={() => navigate('/incidents')}>Back to list</button>
      </div>
    )
  }

  // Filter logs locally if not in semantic mode
  const displayedLogs = searchQuery && !semanticMode
    ? logs.filter(l => l.log_content.toLowerCase().includes(searchQuery.toLowerCase()))
    : logs

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header & Back Button */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button className="btn btn-ghost btn-icon" onClick={() => navigate('/incidents')}>
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="flex items-center gap-2 mb-2" style={{ marginBottom: 4 }}>
              <span className="text-2 font-mono">INC-{incident.id}</span>
              <SeverityBadge severity={incident.severity} />
              <StatusBadge status={incident.status} />
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 700 }}>{incident.title}</h1>
          </div>
        </div>

        {/* Status Actions */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-2">Lifecycle:</span>
          <div className="status-flow">
            <button 
              className={`status-step ${incident.status === 'OPEN' ? 'active' : 'done'}`}
              onClick={() => handleStatusChange('OPEN')}
            >
              Open
            </button>
            <span className="status-arrow">→</span>
            <button 
              className={`status-step ${incident.status === 'INVESTIGATING' ? 'active' : incident.status === 'RESOLVED' ? 'done' : ''}`}
              onClick={() => handleStatusChange('INVESTIGATING')}
            >
              Investigating
            </button>
            <span className="status-arrow">→</span>
            <button 
              className={`status-step ${incident.status === 'RESOLVED' ? 'active' : ''}`}
              onClick={() => handleStatusChange('RESOLVED')}
            >
              Resolved
            </button>
          </div>
        </div>
      </div>

      {/* Description panel */}
      <div className="card">
        <div className="section-header">
          <span className="section-title">Incident Symptoms & Description</span>
          <span className="text-sm text-2">
            Opened {formatDistanceToNow(new Date(incident.created_at), { addSuffix: true })}
            {incident.resolved_at && ` • Resolved ${formatDistanceToNow(new Date(incident.resolved_at), { addSuffix: true })}`}
          </span>
        </div>
        <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--text-2)' }}>{incident.description}</p>
      </div>

      {/* Main Tab Controller */}
      <div className="tabs">
        <button className={`tab ${activeTab === 'LOGS' ? 'active' : ''}`} onClick={() => setActiveTab('LOGS')}>
          <Terminal size={14} /> Log Analyzer ({logs.length})
        </button>
        <button className={`tab ${activeTab === 'RCA' ? 'active' : ''}`} onClick={() => setActiveTab('RCA')}>
          <Sparkles size={14} /> Root Cause Analysis (AI)
        </button>
        <button className={`tab ${activeTab === 'POSTMORTEM' ? 'active' : ''}`} onClick={() => setActiveTab('POSTMORTEM')}>
          <FileText size={14} /> SRE Postmortem (AI)
        </button>
        <button className={`tab ${activeTab === 'CHAT' ? 'active' : ''}`} onClick={() => setActiveTab('CHAT')}>
          <MessageSquare size={14} /> Chat Assistant (RAG)
        </button>
      </div>

      {/* Error alert banner */}
      {aiError && (
        <div className="ai-card" style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid var(--danger)', color: '#f87171' }}>
          <div className="flex items-start gap-2">
            <ShieldAlert size={16} style={{ marginTop: 2, flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>AI Engine Error</div>
              <p className="text-sm" style={{ opacity: 0.9 }}>{aiError}</p>
            </div>
          </div>
        </div>
      )}

      {/* Tab contents */}
      
      {/* 1. LOGS TAB */}
      {activeTab === 'LOGS' && (
        <div className="grid-2">
          {/* Logs search and listing */}
          <div className="card flex" style={{ flexDirection: 'column', gap: 16 }}>
            <div className="section-header" style={{ marginBottom: 0 }}>
              <span className="section-title">Incident Log Streams</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowBulkModal(true)}>
                <FileUp size={14} /> Bulk Ingest
              </button>
            </div>

            {/* Local / Semantic Search Bar */}
            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="search-bar" style={{ flex: 1 }}>
                <Search size={14} className="search-bar-icon" />
                <input 
                  type="text" 
                  placeholder={semanticMode ? "Vector Search (e.g. database connect failure)" : "Search term filter..."}
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
              </div>
              <button 
                type="button" 
                className={`btn btn-sm ${semanticMode ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => {
                  setSemanticMode(!semanticMode)
                  setSearchResults([])
                }}
              >
                🧬 Vector
              </button>
              {semanticMode && (
                <button type="submit" className="btn btn-primary btn-sm" disabled={searching}>
                  {searching ? 'Searching...' : 'Search'}
                </button>
              )}
            </form>

            {/* List */}
            <div className="log-viewer" style={{ maxHeight: 420, overflowY: 'auto', background: '#05050a', padding: 12, borderRadius: 8, border: '1px solid var(--border)' }}>
              {semanticMode && searchResults.length > 0 ? (
                // Semantic Search Results
                searchResults.map((r, i) => (
                  <div key={i} className="search-result">
                    <span className="search-distance">{(1 - r.distance).toFixed(3)}</span>
                    <span className="search-text">{r.chunk_text}</span>
                  </div>
                ))
              ) : displayedLogs.length === 0 ? (
                <div className="empty">No log lines available. Use bulk ingest or add single log.</div>
              ) : (
                // Raw log output
                displayedLogs.map((l) => {
                  const contentLower = l.log_content.toLowerCase()
                  const levelClass = contentLower.includes('error') || contentLower.includes('fatal') 
                    ? 'log-level-error' 
                    : contentLower.includes('warn') 
                      ? 'log-level-warn' 
                      : 'log-level-info'
                  return (
                    <div key={l.id} className="log-line">
                      <span className="log-ts">#{l.id}</span>
                      <span className="log-src">[{l.source}]</span>
                      <span className={`log-msg ${levelClass}`}>{l.log_content}</span>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Single log ingestion input */}
          <div className="card">
            <span className="section-title mb-4" style={{ display: 'block' }}>Simulate Single Log Ingestion</span>
            <form onSubmit={handleAddSingleLog} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label>Log Source</label>
                <select value={singleSource} onChange={e => setSingleSource(e.target.value)}>
                  <option value="application">application-service</option>
                  <option value="database">postgres-db</option>
                  <option value="cache">redis-cache</option>
                  <option value="ingress">nginx-ingress</option>
                </select>
              </div>
              <div className="form-group">
                <label>Log Message / Content</label>
                <textarea 
                  placeholder="e.g. 2026-06-06 13:42:01 ERROR Connection timeout in pgpool"
                  value={singleContent}
                  onChange={e => setSingleContent(e.target.value)}
                  required 
                />
              </div>
              <button type="submit" className="btn btn-primary">
                Ingest & Vectorize
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. RCA TAB */}
      {activeTab === 'RCA' && (
        <div className="flex" style={{ flexDirection: 'column', gap: 16 }}>
          <div className="flex justify-between items-center">
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>Root Cause Analysis (RCA)</h3>
              <p className="text-2 text-sm">Grounded semantic context processed through LLM inference</p>
            </div>
            <button className="btn btn-ai" onClick={handleGenerateRca} disabled={generatingRca}>
              <Sparkles size={14} /> {generatingRca ? 'Running RAG Inference...' : 'Generate AI RCA'}
            </button>
          </div>

          {rca ? (
            <div className="ai-card rca-grid">
              <div className="rca-item">
                <div className="rca-item-label">Detected Root Cause</div>
                <div className="rca-item-value" style={{ fontWeight: 500 }}>{rca.root_cause}</div>
              </div>
              <div className="rca-item">
                <div className="rca-item-label">Impact Analysis</div>
                <div className="rca-item-value">{rca.impact}</div>
              </div>
              <div className="rca-item">
                <div className="rca-item-label">Action Resolution</div>
                <div className="rca-item-value">{rca.resolution}</div>
              </div>
              <div className="rca-item">
                <div className="rca-item-label">Preventive Action Items</div>
                <div className="rca-item-value">
                  <ul className="rca-list">
                    {rca.preventive_actions.map((act, i) => (
                      <li key={i}>{act}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="empty">
              <div className="empty-icon"><HelpCircle size={32} /></div>
              <p>No Root Cause Analysis generated yet. Click above to execute.</p>
            </div>
          )}
        </div>
      )}

      {/* 3. POSTMORTEM TAB */}
      {activeTab === 'POSTMORTEM' && (
        <div className="flex" style={{ flexDirection: 'column', gap: 16 }}>
          <div className="flex justify-between items-center">
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>System Incident Postmortem</h3>
              <p className="text-2 text-sm">Generates chronological event timeline and learnings</p>
            </div>
            <button className="btn btn-ai" onClick={handleGeneratePostmortem} disabled={generatingPm}>
              <FileText size={14} /> {generatingPm ? 'Generating Postmortem...' : 'Create Postmortem Report'}
            </button>
          </div>

          {postmortem ? (
            <div className="ai-card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div className="flex justify-between" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
                <div>
                  <h2 style={{ fontSize: 18, fontWeight: 700 }}>{postmortem.title}</h2>
                  <p className="text-2 text-sm">Incident #{postmortem.incident_id} • Severity: {postmortem.severity}</p>
                </div>
                <div className="text-sm text-2 text-right">
                  Logs Processed: <strong>{postmortem.log_count}</strong><br />
                  Similar Incidents Scanned: <strong>{postmortem.similar_incidents_found}</strong>
                </div>
              </div>

              <div>
                <h4 style={{ fontSize: 13, textTransform: 'uppercase', color: 'var(--text-3)', marginBottom: 6 }}>Executive Summary</h4>
                <p style={{ lineHeight: 1.6, fontSize: 14 }}>{postmortem.summary}</p>
              </div>

              <div>
                <h4 style={{ fontSize: 13, textTransform: 'uppercase', color: 'var(--text-3)', marginBottom: 8 }}>Estimated Incident Timeline</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: '#05050a', padding: 14, borderRadius: 8, border: '1px solid var(--border)' }}>
                  {postmortem.timeline.map((event, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: 10, fontSize: 13 }}>
                      <span style={{ color: 'var(--primary-2)', fontWeight: 600 }}>•</span>
                      <span className="font-mono" style={{ color: 'var(--text-2)' }}>{event}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rca-grid">
                <div className="rca-item">
                  <div className="rca-item-label">Root Cause Analysis</div>
                  <div className="rca-item-value">{postmortem.root_cause}</div>
                </div>
                <div className="rca-item">
                  <div className="rca-item-label">Impact assessment</div>
                  <div className="rca-item-value">{postmortem.impact}</div>
                </div>
                <div className="rca-item">
                  <div className="rca-item-label">Remediation Steps</div>
                  <div className="rca-item-value">{postmortem.resolution}</div>
                </div>
                <div className="rca-item">
                  <div className="rca-item-label">Lessons Learned</div>
                  <div className="rca-item-value">{postmortem.lessons_learned}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="empty">
              <div className="empty-icon"><FileText size={32} /></div>
              <p>No Postmortem generated yet. Click to build report.</p>
            </div>
          )}
        </div>
      )}

      {/* 4. CHAT TAB */}
      {activeTab === 'CHAT' && (
        <div className="card flex" style={{ flexDirection: 'column', gap: 16 }}>
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>AI SRE Incident Assistant</h3>
            <p className="text-2 text-sm">Ask natural language questions grounded in current log vectors</p>
          </div>

          <div className="chat-messages">
            {chatHistory.length === 0 ? (
              <div className="empty" style={{ padding: 24 }}>
                <p>e.g. "When was the database pool exhausted?", "What error occurred at the beginning?"</p>
              </div>
            ) : (
              chatHistory.map((msg, i) => (
                <div key={i} className={`chat-msg ${msg.role}`}>
                  <div className="chat-bubble">{msg.text}</div>
                  {msg.sources && msg.sources.length > 0 && (
                    <div style={{ fontSize: 10, color: 'var(--text-3)', padding: '0 4px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span style={{ fontWeight: 600 }}>Sources used:</span>
                      {msg.sources.map((src, sIdx) => (
                        <code key={sIdx} style={{ fontSize: 9, background: '#05050a', padding: 2, borderRadius: 3 }}>
                          {src}
                        </code>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
            {sendingChat && <div className="chat-msg ai"><div className="chat-bubble font-mono">Running RAG retrieval and inference...</div></div>}
          </div>

          <form onSubmit={handleSendChat} className="chat-input-row">
            <input 
              type="text" 
              className="chat-input"
              placeholder="Ask a question about the logs..."
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              required
            />
            <button type="submit" className="btn btn-primary btn-icon" disabled={sendingChat}>
              <Send size={16} />
            </button>
          </form>
        </div>
      )}

      {/* Bulk Log Ingest Modal */}
      {showBulkModal && (
        <div className="modal-backdrop" onClick={() => setShowBulkModal(false)}>
          <div className="modal" style={{ maxWidth: 640 }} onClick={e => e.stopPropagation()}>
            <h2 className="modal-title">Bulk Ingest Logs</h2>
            <form onSubmit={handleAddBulkLogs} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="form-group">
                <label>Log Source</label>
                <input 
                  type="text" 
                  value={bulkSource} 
                  onChange={e => setBulkSource(e.target.value)}
                  placeholder="e.g. payment-gateway" 
                  required
                />
              </div>
              <div className="form-group">
                <label>Raw Log File Output (Multi-line)</label>
                <textarea 
                  placeholder="Paste raw service logs here. Each line will be chunked, saved, and embedded..."
                  value={bulkContent}
                  onChange={e => setBulkContent(e.target.value)}
                  style={{ minHeight: 220 }}
                  required
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowBulkModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={ingesting}>
                  {ingesting ? 'Chunking & Embedding...' : 'Ingest Logs'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
