export function SeverityBadge({ severity }: { severity: string }) {
  const s = severity.toUpperCase()
  const cls = s === 'CRITICAL' ? 'badge-critical' : s === 'HIGH' ? 'badge-high' : s === 'MEDIUM' ? 'badge-medium' : 'badge-low'
  const dot = s === 'CRITICAL' ? '🔴' : s === 'HIGH' ? '🟠' : s === 'MEDIUM' ? '🟡' : '🟢'
  return <span className={`badge ${cls}`}>{dot} {s}</span>
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase()
  const cls = s === 'OPEN' ? 'badge-open' : s === 'INVESTIGATING' ? 'badge-investigating' : 'badge-resolved'
  const icon = s === 'OPEN' ? '○' : s === 'INVESTIGATING' ? '◎' : '✓'
  return <span className={`badge ${cls}`}>{icon} {s}</span>
}
