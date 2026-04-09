import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup, ZoomControl } from 'react-leaflet'
import L from 'leaflet'
import { getDevices, getLatestReading } from '../api'
import { Card, CardBody, Badge, Spinner, Empty } from '../components/ui'
import { statusColor } from '../utils'
import type { Device } from '../types'

// Custom SVG marker
function makeIcon(active: boolean) {
  const color = active ? '#00D4FF' : '#3D5070'
  const shadow = active ? 'drop-shadow(0 0 6px #00D4FF)' : 'none'
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40">
      <defs>
        <filter id="glow">
          <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
          <feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <ellipse cx="16" cy="38" rx="5" ry="2" fill="rgba(0,0,0,0.3)"/>
      <path d="M16 2 C9 2 4 7 4 14 C4 24 16 36 16 36 C16 36 28 24 28 14 C28 7 23 2 16 2Z"
        fill="${color}" opacity="0.9" filter="${active ? 'url(#glow)' : 'none'}"/>
      <circle cx="16" cy="14" r="5" fill="rgba(0,0,0,0.4)"/>
      <circle cx="16" cy="14" r="3" fill="white" opacity="0.9"/>
    </svg>`
  return L.divIcon({
    html: `<div style="filter:${shadow}">${svg}</div>`,
    iconSize: [32, 40],
    iconAnchor: [16, 40],
    popupAnchor: [0, -42],
    className: '',
  })
}

function DevicePopup({ device }: { device: Device }) {
  const navigate = useNavigate()
  const { data: latest } = useQuery({
    queryKey: ['latest', device.id, 'BHZ'],
    queryFn: () => getLatestReading(device.id, 'BHZ'),
    staleTime: 30_000,
  })

  return (
    <div className="min-w-[200px] font-sans">
      <div className="flex items-center gap-2 mb-2">
        <span className="font-semibold text-sm text-gray-900">{device.name}</span>
        <span className={`text-[10px] px-1.5 py-0.5 rounded border font-mono ${
          device.status === 'Active' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-50 text-gray-500 border-gray-200'
        }`}>{device.status}</span>
      </div>
      <div className="space-y-1 text-xs text-gray-600 font-mono">
        <div className="flex justify-between">
          <span className="text-gray-400">SN</span>
          <span>{device.serialNumber}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-400">Network</span>
          <span>{device.networkCode}_{device.stationCode}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-400">Coords</span>
          <span>{device.latitude.toFixed(3)}, {device.longitude.toFixed(3)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-400">Alt</span>
          <span>{device.altitude} m</span>
        </div>
        {latest && (
          <div className="flex justify-between">
            <span className="text-gray-400">Last BHZ</span>
            <span className="text-blue-600">{new Date(latest.timestamp).toLocaleTimeString()}</span>
          </div>
        )}
      </div>
      <button
        onClick={() => navigate(`/devices/${device.id}`)}
        className="mt-3 w-full text-xs py-1.5 rounded bg-blue-600 text-white hover:bg-blue-700 transition-colors font-medium"
      >
        View Details →
      </button>
    </div>
  )
}

export default function MapPage() {
  const [selected, setSelected] = useState<string | null>(null)

  const { data: devices = [], isLoading } = useQuery({
    queryKey: ['devices'],
    queryFn: getDevices,
    refetchInterval: 30_000,
  })

  const center: [number, number] = devices.length > 0
    ? [
        devices.reduce((s, d) => s + d.latitude, 0) / devices.length,
        devices.reduce((s, d) => s + d.longitude, 0) / devices.length,
      ]
    : [20, 0]

  const zoom = devices.length > 0 ? 5 : 2

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text-primary">Station Map</h1>
          <p className="text-sm text-text-secondary font-mono mt-0.5">
            {devices.length} station{devices.length !== 1 ? 's' : ''} registered
          </p>
        </div>
        <div className="flex gap-3 items-center text-xs font-mono text-text-muted">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan shadow-glow-sm" />
            Active
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-text-muted" />
            Inactive
          </span>
        </div>
      </div>

      <div className="grid lg:grid-cols-4 gap-4">
        {/* Sidebar */}
        <div className="space-y-2">
          {isLoading ? (
            <div className="flex justify-center py-8"><Spinner /></div>
          ) : devices.length === 0 ? (
            <Empty message="No devices" />
          ) : (
            devices.map(d => (
              <Card
                key={d.id}
                glow={selected === d.id}
                className={`cursor-pointer transition-all hover:border-cyan/30 ${selected === d.id ? 'border-cyan/40' : ''}`}
                // @ts-ignore
                onClick={() => setSelected(d.id === selected ? null : d.id)}
              >
                <CardBody className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded bg-cyan/10 flex items-center justify-center text-cyan text-[10px] font-bold font-mono border border-cyan/20">
                      {d.networkCode}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-text-primary truncate">{d.name}</p>
                      <p className="text-[10px] font-mono text-text-muted">
                        {d.latitude.toFixed(2)}, {d.longitude.toFixed(2)}
                      </p>
                    </div>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded border font-mono flex-shrink-0 ${statusColor(d.status)}`}>
                      {d.status === 'Active' ? '●' : '○'}
                    </span>
                  </div>
                </CardBody>
              </Card>
            ))
          )}
        </div>

        {/* Map */}
        <div className="lg:col-span-3 rounded-xl overflow-hidden border border-bg-border" style={{ height: '520px' }}>
          {isLoading ? (
            <div className="flex h-full items-center justify-center bg-bg-surface">
              <Spinner size="lg" />
            </div>
          ) : (
            <MapContainer
              center={center}
              zoom={zoom}
              style={{ width: '100%', height: '100%' }}
              zoomControl={false}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org">OSM</a>'
                url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              />
              <ZoomControl position="bottomright" />
              {devices.map(d => (
                <Marker
                  key={d.id}
                  position={[d.latitude, d.longitude]}
                  icon={makeIcon(d.status === 'Active')}
                  eventHandlers={{ click: () => setSelected(d.id) }}
                >
                  <Popup>
                    <DevicePopup device={d} />
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          )}
        </div>
      </div>
    </div>
  )
}
