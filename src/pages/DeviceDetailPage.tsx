import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getDevice, getReadings, getChannels, getDeviceMqttCredentials, setActiveTenantId } from '../api'
import { useSSE } from '../hooks/useSSE'
import { useAuth } from '../contexts/AuthContext'
import type { Channel, SSEReadingEvent, SeismicReading } from '../types'
import {
  Card, CardHeader, CardBody, Badge, Button, Select, Spinner, Empty,
  Table, Thead, Tbody, Th, Tr, Td
} from '../components/ui'
import { formatDate, statusColor } from '../utils'
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, ReferenceLine, Brush, ReferenceArea
} from 'recharts'

// ── Colors ────────────────────────────────────────────────────────────────────
const CH_COLORS: Record<string, string> = {
  BHZ: '#00D4FF', BHN: '#FFB020', BHE: '#FF4D6A',
  HHZ: '#00D4FF', HHN: '#FFB020', HHE: '#FF4D6A',
  HNZ: '#00D4FF', HNN: '#FFB020', HNE: '#FF4D6A',
  LHZ: '#7C5CFC', LHN: '#FFB020', LHE: '#FF4D6A',
}
const FALLBACK = ['#00D4FF', '#FFB020', '#FF4D6A', '#7C5CFC', '#34D399', '#F472B6']
function chColor(code: string, idx: number) {
  return CH_COLORS[code.toUpperCase()] ?? FALLBACK[idx % FALLBACK.length]
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const s = Math.floor(diff / 1000)
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

function toLocalDatetimeStr(d: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// ── Data builder ──────────────────────────────────────────────────────────────
interface AccelPoint { t: number; [ch: string]: number }

function buildFromSSE(events: SSEReadingEvent[], max = 1200): AccelPoint[] {
  if (!events.length) return []
  const map = new Map<number, AccelPoint>()
  for (const ev of events) {
    const step = 1000 / ev.sampleRate
    for (let i = 0; i < ev.samples.length; i++) {
      const t = Math.round(ev.timestamp + i * step)
      let p = map.get(t)
      if (!p) { p = { t }; map.set(t, p) }
      p[ev.channel] = ev.samples[i]
    }
  }
  let pts = Array.from(map.values()).sort((a, b) => a.t - b.t)
  if (pts.length > max) {
    const s = Math.ceil(pts.length / max)
    pts = pts.filter((_, i) => i % s === 0)
  }
  return pts
}

function buildFromReadings(readings: SeismicReading[], max = 1200): AccelPoint[] {
  if (!readings.length) return []
  const map = new Map<number, AccelPoint>()
  for (const r of readings) {
    const baseT = new Date(r.timestamp).getTime()
    const step = 1000 / r.sampleRate
    for (let i = 0; i < r.samples.length; i++) {
      const t = Math.round(baseT + i * step)
      let p = map.get(t)
      if (!p) { p = { t }; map.set(t, p) }
      p[r.channel] = r.samples[i]
    }
  }
  let pts = Array.from(map.values()).sort((a, b) => a.t - b.t)
  if (pts.length > max) {
    const s = Math.ceil(pts.length / max)
    pts = pts.filter((_, i) => i % s === 0)
  }
  return pts
}

function calcStats(data: AccelPoint[], channels: string[]) {
  const s = new Map<string, { min: number; max: number; peak: number }>()
  for (const ch of channels) {
    let min = Infinity, max = -Infinity
    for (const p of data) {
      const v = p[ch] as number | undefined
      if (v === undefined) continue
      if (v < min) min = v
      if (v > max) max = v
    }
    if (min !== Infinity) s.set(ch, { min, max, peak: Math.max(Math.abs(min), Math.abs(max)) })
  }
  return s
}

type ViewMode = 'live' | 'paused' | 'history'

// ═══════════════════════════════════════════════════════════════════════════════
export default function DeviceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { isSuperAdmin, isTenantAdmin, user } = useAuth()

  const canViewCredentials = isSuperAdmin || isTenantAdmin || (user?.roles.includes('device-manager') ?? false)

  const [showCredentials, setShowCredentials] = useState(false)
  const [maskPassword, setMaskPassword]       = useState(true)
  const [copied, setCopied]                   = useState<string | null>(null)

  const { data: mqttCreds, isFetching: credsLoading, refetch: fetchCreds } = useQuery({
    queryKey: ['mqtt-credentials', id],
    queryFn: () => getDeviceMqttCredentials(id!),
    enabled: false,
  })

  function handleShowCredentials() {
    setShowCredentials(true)
    fetchCreds()
  }

  function copyToClipboard(label: string, value: string) {
    navigator.clipboard.writeText(value)
    setCopied(label)
    setTimeout(() => setCopied(null), 2000)
  }

  const [channel, setChannel]      = useState('All')
  const [mode, setMode]            = useState<ViewMode>('live')
  const [sseActive, setSseActive]  = useState(false)

  // Zoom within chart
  const [customDomain, setCustomDomain] = useState<[number, number] | null>(null)
  const [zoomLeft, setZoomLeft]   = useState<number | null>(null)
  const [zoomRight, setZoomRight] = useState<number | null>(null)

  // Paused
  const frozenRef = useRef<SSEReadingEvent[]>([])

  // History
  const [histFrom, setHistFrom] = useState(() => {
    const d = new Date(); d.setHours(d.getHours() - 1)
    return toLocalDatetimeStr(d)
  })
  const [histTo, setHistTo] = useState(() => toLocalDatetimeStr(new Date()))
  const [historyRange, setRange] = useState('1h')

  // ── Device + channels ────────────────────────────────────────────
  const { data: device, isLoading: devLoading } = useQuery({
    queryKey: ['device', id], queryFn: () => getDevice(id!), enabled: !!id,
  })

  useEffect(() => {
    if (isSuperAdmin && device?.tenantId) setActiveTenantId(device.tenantId)
  }, [isSuperAdmin, device?.tenantId])

  const { data: channels = [], isLoading: chLoading } = useQuery({
    queryKey: ['channels', id], queryFn: () => getChannels(id!),
    enabled: !!id, refetchInterval: 15_000,
  })

  const channelOptions = useMemo(() => {
    const codes = channels.map(c => c.code)
    return codes.length ? ['All', ...codes] : ['All', 'BHZ', 'BHN', 'BHE']
  }, [channels])

  // ── SSE ──────────────────────────────────────────────────────────
  const { events: sseEvents, connected: sseConnected, clear: clearSSE } = useSSE(
    sseActive ? id ?? null : null, undefined
  )

  // ── History fetch ────────────────────────────────────────────────
  const { data: histReadings, isLoading: histLoading } = useQuery({
    queryKey: ['hist-chart', id, histFrom, histTo, channel],
    queryFn: () => getReadings(id!, {
      from: new Date(histFrom).toISOString(),
      to: new Date(histTo).toISOString(),
      channel: channel === 'All' ? undefined : channel,
      limit: 2000,
    }),
    enabled: mode === 'history' && !!id,
  })

  // ── Reading history table ────────────────────────────────────────
  const fromDate = useMemo(() => {
    const d = new Date()
    if (historyRange === '1h') d.setHours(d.getHours() - 1)
    if (historyRange === '6h') d.setHours(d.getHours() - 6)
    if (historyRange === '24h') d.setDate(d.getDate() - 1)
    if (historyRange === '7d') d.setDate(d.getDate() - 7)
    return d.toISOString()
  }, [historyRange])

  const { data: readings, isLoading: rLoading } = useQuery({
    queryKey: ['readings', id, channel, historyRange],
    queryFn: () => getReadings(id!, {
      from: fromDate, to: new Date().toISOString(),
      channel: channel === 'All' ? undefined : channel, limit: 500,
    }),
    enabled: !!id,
  })

  // ── Chart data ──────────────────────────────────────────────────
  const sourceEvents = mode === 'paused' ? frozenRef.current : sseEvents

  const { fullData, activeChannels } = useMemo(() => {
    if (mode === 'history') {
      if (!histReadings?.items?.length) return { fullData: [] as AccelPoint[], activeChannels: [] as string[] }
      const data = buildFromReadings(histReadings.items)
      const chs = [...new Set(histReadings.items.map(r => r.channel))].sort()
      return { fullData: data, activeChannels: chs }
    }
    if (!sourceEvents.length) return { fullData: [] as AccelPoint[], activeChannels: [] as string[] }
    const filtered = channel === 'All' ? sourceEvents : sourceEvents.filter(e => e.channel === channel)
    const data = buildFromSSE(filtered)
    const chs = [...new Set(filtered.map(e => e.channel))].sort()
    return { fullData: data, activeChannels: chs }
  }, [mode, sourceEvents, histReadings, channel])

  // Visible = all data (rolling 1h buffer in useSSE), optionally zoomed
  const visibleData = useMemo(() => {
    if (!fullData.length) return []
    if (customDomain) return fullData.filter(p => p.t >= customDomain[0] && p.t <= customDomain[1])
    return fullData
  }, [fullData, customDomain])

  const visibleStats = useMemo(() => calcStats(visibleData, activeChannels), [visibleData, activeChannels])

  // ── Actions ─────────────────────────────────────────────────────
  function startLive() {
    setMode('live'); setSseActive(true); setCustomDomain(null)
  }
  function pauseLive() {
    frozenRef.current = [...sseEvents]; setSseActive(false); setMode('paused')
  }
  function resumeLive() {
    setMode('live'); setSseActive(true); setCustomDomain(null)
  }
  function goHistory() {
    setSseActive(false); setMode('history'); setCustomDomain(null)
  }
  function stopStream() {
    setSseActive(false); clearSSE(); frozenRef.current = []
    setMode('live'); setCustomDomain(null)
  }
  const resetZoom = useCallback(() => setCustomDomain(null), [])

  // Drag zoom
  const onMouseDown = useCallback((e: any) => { if (e?.activeLabel) setZoomLeft(e.activeLabel) }, [])
  const onMouseMove = useCallback((e: any) => { if (zoomLeft && e?.activeLabel) setZoomRight(e.activeLabel) }, [zoomLeft])
  const onMouseUp = useCallback(() => {
    if (zoomLeft && zoomRight && Math.abs(zoomRight - zoomLeft) > 100) {
      setCustomDomain([Math.min(zoomLeft, zoomRight), Math.max(zoomLeft, zoomRight)])
    }
    setZoomLeft(null); setZoomRight(null)
  }, [zoomLeft, zoomRight])

  // History helpers
  function histJump(minutes: number) {
    const to = new Date()
    const from = new Date(to.getTime() - minutes * 60_000)
    setHistFrom(toLocalDatetimeStr(from)); setHistTo(toLocalDatetimeStr(to))
    queryClient.invalidateQueries({ queryKey: ['hist-chart'] })
  }
  function histShift(direction: 'back' | 'forward') {
    const fromD = new Date(histFrom), toD = new Date(histTo)
    const span = toD.getTime() - fromD.getTime(), shift = span * 0.5
    if (direction === 'back') {
      setHistFrom(toLocalDatetimeStr(new Date(fromD.getTime() - shift)))
      setHistTo(toLocalDatetimeStr(new Date(toD.getTime() - shift)))
    } else {
      const newTo = new Date(Math.min(toD.getTime() + shift, Date.now()))
      setHistFrom(toLocalDatetimeStr(new Date(newTo.getTime() - span)))
      setHistTo(toLocalDatetimeStr(newTo))
    }
    queryClient.invalidateQueries({ queryKey: ['hist-chart'] })
  }

  // Duration label
  const durationLabel = useMemo(() => {
    if (visibleData.length < 2) return ''
    const span = visibleData[visibleData.length - 1].t - visibleData[0].t
    const sec = Math.round(span / 1000)
    if (sec < 60) return `${sec}s`
    const min = Math.round(sec / 60)
    if (min < 60) return `${min}m`
    const h = Math.floor(min / 60)
    const rm = min % 60
    return rm > 0 ? `${h}h ${rm}m` : `${h}h`
  }, [visibleData])

  // ── Render ──────────────────────────────────────────────────────
  if (devLoading) return <div className="flex h-96 items-center justify-center"><Spinner /></div>
  if (!device) return (
    <div className="p-6 text-center">
      <p className="text-text-muted font-mono">Device not found</p>
      <Button className="mt-4" variant="ghost" onClick={() => navigate('/devices')}>← Back</Button>
    </div>
  )

  const isStreaming = mode === 'live' || mode === 'paused'

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/devices')} className="text-text-muted hover:text-cyan transition-colors text-sm font-mono">← Devices</button>
          <div className="w-px h-4 bg-bg-border" />
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-semibold text-text-primary">{device.name}</h1>
              <span className={`text-xs px-2 py-0.5 rounded border font-mono ${statusColor(device.status)}`}>{device.status}</span>
            </div>
            <p className="text-sm font-mono text-text-muted mt-0.5">{device.networkCode}_{device.stationCode} · {device.serialNumber}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {!sseActive && mode !== 'paused' && mode !== 'history' && (
            <Button variant="primary" size="sm" onClick={startLive}>
              <span className="w-2 h-2 rounded-full bg-bg-base animate-pulse" /> Go Live
            </Button>
          )}
          {mode === 'live' && sseActive && (
            <Button variant="outline" size="sm" onClick={pauseLive}>⏸ Pause</Button>
          )}
          {mode === 'paused' && (
            <Button variant="primary" size="sm" onClick={resumeLive}>▶ Resume</Button>
          )}
          {(mode === 'live' || mode === 'paused') && (
            <Button variant="ghost" size="sm" onClick={goHistory}>📅 History</Button>
          )}
          {mode === 'history' && (
            <Button variant="primary" size="sm" onClick={startLive}>
              <span className="w-2 h-2 rounded-full bg-bg-base animate-pulse" /> Back to Live
            </Button>
          )}
          {(sseActive || mode === 'paused') && (
            <Button variant="danger" size="sm" onClick={stopStream}>■ Stop</Button>
          )}
        </div>
      </div>

      {/* Meta */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Latitude', value: device.latitude.toFixed(4) + '°' },
          { label: 'Longitude', value: device.longitude.toFixed(4) + '°' },
          { label: 'Altitude', value: device.altitude + ' m' },
          { label: 'Channels', value: channels.length > 0 ? String(channels.length) : '—' },
        ].map(m => (
          <Card key={m.label}><CardBody>
            <p className="text-xs text-text-muted font-mono uppercase tracking-widest">{m.label}</p>
            <p className="text-base font-mono text-cyan mt-1">{m.value}</p>
          </CardBody></Card>
        ))}
      </div>

      {/* MQTT Credentials */}
      {canViewCredentials && (
        <Card>
          <CardHeader>
            <span className="text-sm font-semibold text-text-primary">MQTT Credentials</span>
            {!showCredentials && (
              <Button variant="outline" size="sm" onClick={handleShowCredentials}>
                Show Credentials
              </Button>
            )}
          </CardHeader>
          {showCredentials && (
            <CardBody>
              {credsLoading && <div className="flex justify-center py-4"><Spinner /></div>}
              {mqttCreds && (
                <div className="space-y-3">
                  {([
                    { label: 'MQTT_DEVICE_ID',       value: mqttCreds.MQTT_DEVICE_ID },
                    { label: 'MQTT_DEVICE_PASSWORD',  value: mqttCreds.MQTT_DEVICE_PASSWORD, secret: true },
                    { label: 'MQTT_TENANT_ID',        value: mqttCreds.MQTT_TENANT_ID },
                  ] as { label: string; value: string; secret?: boolean }[]).map(({ label, value, secret }) => (
                    <div key={label} className="flex items-center justify-between gap-4 rounded-lg bg-bg-raised border border-bg-border px-4 py-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-mono text-text-muted uppercase tracking-widest mb-1">{label}</p>
                        <p className="text-xs font-mono text-text-primary truncate">
                          {secret && maskPassword ? '••••••••••••••••' : value}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {secret && (
                          <button
                            onClick={() => setMaskPassword(p => !p)}
                            className="text-[10px] font-mono text-text-muted hover:text-cyan transition-colors px-2 py-1 border border-bg-border rounded">
                            {maskPassword ? 'Reveal' : 'Hide'}
                          </button>
                        )}
                        <button
                          onClick={() => copyToClipboard(label, value)}
                          className="text-[10px] font-mono px-2 py-1 border border-bg-border rounded transition-colors hover:border-cyan/40 hover:text-cyan text-text-muted">
                          {copied === label ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          )}
        </Card>
      )}

      {/* Channels */}
      <Card glow={channels.length > 0}>
        <CardHeader>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-text-primary">Discovered Channels</span>
            {chLoading && <Spinner size="sm" />}
            {!chLoading && channels.length > 0 && <Badge label={`${channels.length} active`} variant="active" />}
          </div>
        </CardHeader>
        <CardBody>
          {chLoading ? <div className="flex justify-center py-6"><Spinner /></div>
          : channels.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-6 text-text-muted">
              <p className="text-sm font-mono">No channels discovered yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {channels.map((ch, i) => (
                <ChannelCard key={ch.code} channel={ch} color={chColor(ch.code, i)}
                  onSelect={() => setChannel(ch.code)} isSelected={channel === ch.code} />
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* ── ACCELERATION CHART ───────────────────────────────────── */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {(isStreaming || mode === 'history') && (
        <Card glow>
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-text-primary">Acceleration</span>
              {mode === 'live' && sseConnected && <Badge label="LIVE" variant="active" />}
              {mode === 'paused' && <Badge label="PAUSED" variant="amber" />}
              {mode === 'history' && <Badge label="HISTORY" variant="cyan" />}
              {histLoading && <Spinner size="sm" />}
              <Select options={channelOptions.map(c => ({ value: c, label: c }))} value={channel}
                onChange={e => setChannel(e.target.value)} className="w-24 text-xs py-0.5" />
            </div>
            <div className="flex items-center gap-4 text-xs font-mono text-text-muted">
              {durationLabel && <span>{durationLabel}</span>}
              <span>{visibleData.length} pts</span>
              {isStreaming && (
                <button onClick={() => { clearSSE(); frozenRef.current = []; resetZoom() }}
                  className="hover:text-red transition-colors">Clear</button>
              )}
            </div>
          </CardHeader>
          <CardBody className="pb-3">

            {/* ── History controls ──────────────────────────────── */}
            {mode === 'history' && (
              <div className="mb-4 space-y-3">
                <div className="flex items-end gap-3 flex-wrap">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-mono text-text-muted uppercase tracking-widest">From</label>
                    <input type="datetime-local" value={histFrom} onChange={e => setHistFrom(e.target.value)}
                      className="bg-bg-raised border border-bg-border rounded-lg px-3 py-1.5 text-xs text-text-primary font-mono outline-none focus:border-cyan/50" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-mono text-text-muted uppercase tracking-widest">To</label>
                    <input type="datetime-local" value={histTo} onChange={e => setHistTo(e.target.value)}
                      className="bg-bg-raised border border-bg-border rounded-lg px-3 py-1.5 text-xs text-text-primary font-mono outline-none focus:border-cyan/50" />
                  </div>
                  <Button size="sm" onClick={() => queryClient.invalidateQueries({ queryKey: ['hist-chart'] })}>Load</Button>
                  <div className="flex items-center gap-1 ml-2">
                    <button onClick={() => histShift('back')} className="px-2 py-1.5 text-xs font-mono text-text-muted border border-bg-border rounded-l-lg hover:text-cyan hover:bg-bg-raised transition-colors">◀</button>
                    <button onClick={() => histShift('forward')} className="px-2 py-1.5 text-xs font-mono text-text-muted border border-bg-border rounded-r-lg hover:text-cyan hover:bg-bg-raised transition-colors">▶</button>
                  </div>
                </div>
                <div className="flex gap-2">
                  {[{ label: 'Last 5m', m: 5 }, { label: 'Last 30m', m: 30 }, { label: 'Last 1h', m: 60 },
                    { label: 'Last 6h', m: 360 }, { label: 'Last 24h', m: 1440 }].map(q => (
                    <button key={q.label} onClick={() => histJump(q.m)}
                      className="px-2 py-1 text-[10px] font-mono text-text-muted border border-bg-border rounded-lg hover:text-cyan hover:bg-bg-raised hover:border-cyan/20 transition-colors">
                      {q.label}</button>
                  ))}
                </div>
              </div>
            )}

            {/* ── Live/Paused toolbar ──────────────────────────── */}
            {isStreaming && fullData.length > 0 && (
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-4">
                  {activeChannels.map((code, i) => (
                    <div key={code} className="flex items-center gap-1.5">
                      <span className="w-3 h-0.5 rounded-full" style={{ backgroundColor: chColor(code, i) }} />
                      <span className="text-[10px] font-mono font-bold" style={{ color: chColor(code, i) }}>{code}</span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  {customDomain && (
                    <button onClick={resetZoom}
                      className="px-2.5 py-1 text-[10px] font-mono text-amber bg-amber/10 border border-amber/20 rounded-lg hover:bg-amber/20 transition-colors">
                      Reset Zoom
                    </button>
                  )}
                  <p className="text-[10px] font-mono text-text-muted">
                    Drag to zoom • Brush to pan
                  </p>
                </div>
              </div>
            )}

            {/* ── History legend ────────────────────────────────── */}
            {mode === 'history' && fullData.length > 0 && (
              <div className="flex items-center gap-4 mb-3">
                {activeChannels.map((code, i) => (
                  <div key={code} className="flex items-center gap-1.5">
                    <span className="w-3 h-0.5 rounded-full" style={{ backgroundColor: chColor(code, i) }} />
                    <span className="text-[10px] font-mono font-bold" style={{ color: chColor(code, i) }}>{code}</span>
                  </div>
                ))}
              </div>
            )}

            {/* ── Chart ────────────────────────────────────────── */}
            {fullData.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-16 text-text-muted font-mono text-sm">
                {mode === 'history' && !histLoading
                  ? <span>No data for this time range</span>
                  : <><Spinner size="sm" /><span>{mode === 'history' ? 'Loading…' : 'Waiting for MQTT packets…'}</span></>}
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={visibleData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}
                    onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E2A3D" strokeOpacity={0.5} vertical={false} />
                    <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']}
                      tickFormatter={(t: number) => {
                        const d = new Date(t)
                        return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}:${d.getSeconds().toString().padStart(2,'0')}`
                      }}
                      stroke="#3D5070" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: '#3D5070' }}
                      axisLine={{ stroke: '#1E2A3D' }} tickLine={false} />
                    <YAxis domain={['auto', 'auto']} stroke="#3D5070"
                      tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: '#3D5070' }}
                      axisLine={{ stroke: '#1E2A3D' }} tickLine={false} width={55}
                      tickFormatter={(v: number) => v.toFixed(1)}
                      label={{ value: 'Acceleration', angle: -90, position: 'insideLeft',
                        style: { fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: '#3D5070' }, offset: 5 }} />
                    <ReferenceLine y={0} stroke="#3D5070" strokeWidth={0.5} />
                    <Tooltip contentStyle={{ background: '#0D1220', border: '1px solid #1E2A3D', borderRadius: 8,
                        fontSize: 11, fontFamily: 'JetBrains Mono, monospace', padding: '8px 12px' }}
                      labelFormatter={(t: number) => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      formatter={(value: number, name: string) => [value.toFixed(6), name]} />
                    {zoomLeft && zoomRight && (
                      <ReferenceArea x1={Math.min(zoomLeft, zoomRight)} x2={Math.max(zoomLeft, zoomRight)}
                        strokeOpacity={0.3} fill="#00D4FF" fillOpacity={0.1} />
                    )}
                    {activeChannels.map((code, i) => (
                      <Line key={code} type="monotone" dataKey={code} stroke={chColor(code, i)}
                        strokeWidth={1.2} dot={false} isAnimationActive={false} connectNulls={false} />
                    ))}
                    <Brush dataKey="t" height={24} stroke="#1E2A3D" fill="#0D1220"
                      tickFormatter={(t: number) => {
                        const d = new Date(t)
                        return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}:${d.getSeconds().toString().padStart(2,'0')}`
                      }} />
                  </LineChart>
                </ResponsiveContainer>

                {/* Stats + time range */}
                <div className="flex gap-6 mt-3 pt-3 border-t border-bg-border flex-wrap">
                  {activeChannels.map((code, i) => {
                    const s = visibleStats.get(code)
                    if (!s) return null
                    return (
                      <div key={code} className="flex items-center gap-3">
                        <span className="text-xs font-mono font-bold" style={{ color: chColor(code, i) }}>{code}</span>
                        <div className="flex gap-3 text-[10px] font-mono text-text-muted">
                          <span>peak: <span className="text-text-secondary">{s.peak.toFixed(4)}</span></span>
                          <span>min: <span className="text-red">{s.min.toFixed(4)}</span></span>
                          <span>max: <span className="text-green">{s.max.toFixed(4)}</span></span>
                        </div>
                      </div>
                    )
                  })}
                  {visibleData.length >= 2 && (
                    <span className="text-[10px] font-mono text-text-muted ml-auto">
                      {new Date(visibleData[0].t).toLocaleTimeString('tr-TR')}
                      {' — '}
                      {new Date(visibleData[visibleData.length - 1].t).toLocaleTimeString('tr-TR')}
                    </span>
                  )}
                </div>
              </>
            )}
          </CardBody>
        </Card>
      )}

      {/* Reading history table */}
      <Card>
        <CardHeader>
          <span className="text-sm font-semibold text-text-primary">Reading History</span>
          <div className="flex gap-2">
            <Select options={channelOptions.map(c => ({ value: c, label: c }))} value={channel}
              onChange={e => setChannel(e.target.value)} className="w-24 text-xs py-1" />
            <Select options={[
              { value: '1h', label: '1 hour' }, { value: '6h', label: '6 hours' },
              { value: '24h', label: '24h' }, { value: '7d', label: '7 days' },
            ]} value={historyRange} onChange={e => setRange(e.target.value)} className="w-24 text-xs py-1" />
          </div>
        </CardHeader>
        <CardBody className="p-0">
          {rLoading ? <div className="flex justify-center py-10"><Spinner /></div>
          : !readings || readings.items.length === 0 ? <Empty message="No readings in this time range" />
          : (
            <Table>
              <Thead><tr><Th>Timestamp</Th><Th>Channel</Th><Th>Sample Rate</Th><Th>Samples</Th><Th>Min / Max</Th></tr></Thead>
              <Tbody>
                {readings.items.map(r => {
                  const min = Math.min(...r.samples).toFixed(4)
                  const max = Math.max(...r.samples).toFixed(4)
                  const color = chColor(r.channel, 0)
                  return (
                    <Tr key={r.id}>
                      <Td><span className="font-mono text-xs">{formatDate(r.timestamp)}</span></Td>
                      <Td><span className="px-2 py-0.5 rounded text-xs font-mono border"
                        style={{ color, backgroundColor: `${color}15`, borderColor: `${color}30` }}>{r.channel}</span></Td>
                      <Td><span className="font-mono text-xs text-text-secondary">{r.sampleRate} Hz</span></Td>
                      <Td><span className="font-mono text-xs text-text-secondary">{r.sampleCount}</span></Td>
                      <Td><span className="font-mono text-xs"><span className="text-red">{min}</span>
                        <span className="text-text-muted mx-1">/</span><span className="text-green">{max}</span></span></Td>
                    </Tr>
                  )
                })}
              </Tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </div>
  )
}

// ── Channel Card ──────────────────────────────────────────────────────────────
function ChannelCard({ channel, color, onSelect, isSelected }: {
  channel: Channel; color: string; onSelect: () => void; isSelected: boolean
}) {
  const isRecent = (Date.now() - new Date(channel.lastSeenAt).getTime()) < 60_000
  return (
    <button onClick={onSelect}
      className={`text-left rounded-lg border p-4 transition-all ${
        isSelected ? 'border-cyan/40 bg-cyan/5 shadow-glow-sm' : 'border-bg-border bg-bg-raised hover:border-cyan/20'}`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded text-xs font-bold font-mono border"
            style={{ color, backgroundColor: `${color}15`, borderColor: `${color}30` }}>{channel.code}</span>
          {isRecent && <span className="flex items-center gap-1 text-[10px] font-mono text-green">
            <span className="w-1.5 h-1.5 rounded-full bg-green animate-pulse" /> LIVE</span>}
        </div>
        <span className="text-xs font-mono text-text-muted">{channel.sampleRate} Hz</span>
      </div>
      <div className="space-y-1.5">
        <div className="flex justify-between">
          <span className="text-[10px] font-mono text-text-muted uppercase tracking-widest">First seen</span>
          <span className="text-xs font-mono text-text-secondary">{formatDate(channel.firstSeenAt)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[10px] font-mono text-text-muted uppercase tracking-widest">Last seen</span>
          <span className={`text-xs font-mono ${isRecent ? 'text-green' : 'text-text-secondary'}`}>{timeAgo(channel.lastSeenAt)}</span>
        </div>
      </div>
    </button>
  )
}