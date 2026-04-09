import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { getDevices, getHealth, getLatestReading } from '../api'
import { Card, CardBody, CardHeader, Badge, Spinner, Empty } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { formatDate, healthColor, statusColor } from '../utils'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const { data: devices = [], isLoading: devLoading } = useQuery({
    queryKey: ['devices'],
    queryFn: getDevices,
    refetchInterval: 30_000,
  })

  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: getHealth,
    refetchInterval: 15_000,
  })

  const firstDevice = devices[0]

  const { data: latestBHZ } = useQuery({
    queryKey: ['latest', firstDevice?.id, 'BHZ'],
    queryFn:  () => getLatestReading(firstDevice!.id, 'BHZ'),
    enabled:  !!firstDevice,
    refetchInterval: 10_000,
  })

  const activeDevices   = devices.filter(d => d.status === 'Active').length
  const inactiveDevices = devices.filter(d => d.status === 'Inactive').length

  // Calculate total discovered channels across all devices
  const totalChannels = useMemo(() =>
    devices.reduce((sum, d) => sum + (d.channels?.length ?? 0), 0),
    [devices]
  )

  const chartData = latestBHZ?.samples.map((v, i) => ({ i, v })) ?? []

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold text-text-primary">Dashboard</h1>
        <p className="text-sm text-text-secondary mt-0.5 font-mono">
          Welcome back, <span className="text-cyan">{user?.username}</span>
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Devices"   value={devices.length}  icon="📡" loading={devLoading} />
        <StatCard label="Active"          value={activeDevices}   icon="✅" color="text-green" />
        <StatCard label="Inactive"        value={inactiveDevices} icon="⚫" color="text-text-muted" />
        <StatCard label="Channels"        value={totalChannels}   icon="📊" loading={devLoading} />
      </div>

      {/* Health + Latest reading */}
      <div className="grid lg:grid-cols-2 gap-4">
        {/* Health */}
        <Card>
          <CardHeader>
            <span className="text-sm font-semibold text-text-primary">System Health</span>
            {health && (
              <Badge
                label={health.status}
                variant={health.status === 'Healthy' ? 'active' : 'amber'}
              />
            )}
          </CardHeader>
          <CardBody className="space-y-3">
            {health ? Object.entries(health.entries).map(([name, entry]) => (
              <div key={name} className="flex items-center justify-between">
                <span className="text-sm font-mono text-text-secondary capitalize">{name}</span>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-mono ${healthColor(entry.status)}`}>{entry.status}</span>
                  <span className="text-xs text-text-muted font-mono">{entry.duration?.slice(6, 14)}</span>
                </div>
              </div>
            )) : (
              <div className="flex justify-center py-4"><Spinner /></div>
            )}
          </CardBody>
        </Card>

        {/* Latest BHZ reading */}
        <Card glow={!!latestBHZ}>
          <CardHeader>
            <span className="text-sm font-semibold text-text-primary">Latest BHZ Waveform</span>
            {latestBHZ && (
              <span className="text-xs font-mono text-text-muted">
                {new Date(latestBHZ.timestamp).toLocaleTimeString()}
              </span>
            )}
          </CardHeader>
          <CardBody>
            {latestBHZ ? (
              <>
                <div className="flex gap-4 mb-3 text-xs font-mono">
                  <span className="text-text-muted">SR: <span className="text-cyan">{latestBHZ.sampleRate} Hz</span></span>
                  <span className="text-text-muted">N: <span className="text-cyan">{latestBHZ.sampleCount}</span></span>
                  <span className="text-text-muted">CH: <span className="text-cyan">{latestBHZ.channel}</span></span>
                </div>
                <ResponsiveContainer width="100%" height={100}>
                  <AreaChart data={chartData} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="waveGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#00D4FF" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#00D4FF" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="i" hide />
                    <YAxis hide />
                    <Tooltip
                      contentStyle={{ background: '#0D1220', border: '1px solid #1E2A3D', borderRadius: 8, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      labelStyle={{ color: '#7A8BA8' }}
                      formatter={(v: number) => [v.toFixed(4), 'amp']}
                    />
                    <Area type="monotone" dataKey="v" stroke="#00D4FF" strokeWidth={1.5} fill="url(#waveGrad)" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </>
            ) : !firstDevice ? (
              <Empty message="No devices registered" />
            ) : (
              <div className="flex items-center justify-center py-8 gap-2 text-text-muted text-sm font-mono">
                <Spinner size="sm" />
                <span>Waiting for readings…</span>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Device list */}
      <Card>
        <CardHeader>
          <span className="text-sm font-semibold text-text-primary">Devices</span>
          <button
            onClick={() => navigate('/devices')}
            className="text-xs text-cyan hover:text-cyan/80 font-mono transition-colors"
          >
            View all →
          </button>
        </CardHeader>
        <CardBody className="p-0">
          {devLoading ? (
            <div className="flex justify-center py-8"><Spinner /></div>
          ) : devices.length === 0 ? (
            <Empty message="No devices yet" />
          ) : (
            <div className="divide-y divide-bg-border">
              {devices.slice(0, 5).map(device => (
                <div
                  key={device.id}
                  onClick={() => navigate(`/devices/${device.id}`)}
                  className="flex items-center justify-between px-5 py-3 hover:bg-bg-raised cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-cyan/10 border border-cyan/20 flex items-center justify-center text-cyan text-xs font-bold font-mono">
                      {device.networkCode}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-text-primary">{device.name}</p>
                      <p className="text-xs font-mono text-text-muted">{device.serialNumber}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {/* Channel count badge */}
                    {device.channels && device.channels.length > 0 && (
                      <span className="text-[10px] font-mono text-cyan bg-cyan/10 border border-cyan/20 px-1.5 py-0.5 rounded">
                        {device.channels.length} ch
                      </span>
                    )}
                    <span className={`text-xs px-2 py-0.5 rounded border font-mono ${statusColor(device.status)}`}>
                      {device.status}
                    </span>
                    <span className="text-text-muted text-xs font-mono">
                      {device.latitude.toFixed(2)}, {device.longitude.toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  )
}

function StatCard({ label, value, icon, color = 'text-cyan', loading = false }: {
  label: string; value: number; icon: string; color?: string; loading?: boolean
}) {
  return (
    <Card>
      <CardBody className="flex items-center gap-4">
        <div className="text-2xl">{icon}</div>
        <div>
          <p className="text-xs text-text-muted font-mono uppercase tracking-widest">{label}</p>
          {loading
            ? <Spinner size="sm" />
            : <p className={`text-2xl font-semibold font-mono ${color}`}>{value}</p>
          }
        </div>
      </CardBody>
    </Card>
  )
}