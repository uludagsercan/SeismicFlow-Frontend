import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { getDevices, getTenants, registerDevice, deactivateDevice, setActiveTenantId } from '../api'
import type { RegisterDeviceRequest, Channel } from '../types'
import { useAuth } from '../contexts/AuthContext'
import {
  Button, Badge, Card, CardBody, CardHeader,
  Input, Select, Modal, Table, Thead, Tbody, Th, Tr, Td,
  Spinner, Empty, Toast, ToastProvider, ToastViewport
} from '../components/ui'
import { formatDate, statusColor } from '../utils'

const CHANNEL_COLORS: Record<string, string> = {
  BHZ: '#00D4FF', BHN: '#FFB020', BHE: '#FF4D6A',
  HHZ: '#00D4FF', HHN: '#FFB020', HHE: '#FF4D6A',
  LHZ: '#7C5CFC',
}

function getChannelColor(code: string): string {
  return CHANNEL_COLORS[code.toUpperCase()] ?? '#3D5070'
}

const emptyForm: RegisterDeviceRequest = {
  serialNumber: '', name: '', latitude: 0, longitude: 0,
  altitude: 0, networkCode: '', stationCode: '',
}

export default function DevicesPage() {
  const navigate    = useNavigate()
  const qc          = useQueryClient()
  const { isSuperAdmin } = useAuth()
  const [selectedTenantId, setSelectedTenantId] = useState<string>('')
  const [showModal, setShowModal]   = useState(false)
  const [form, setForm]             = useState<RegisterDeviceRequest>(emptyForm)
  const [toast, setToast]           = useState<{ msg: string; type: 'success'|'error' } | null>(null)
  const [newDevicePwd, setNewDevicePwd] = useState<string | null>(null)

  // Super-admin: fetch tenants for the context selector
  const { data: tenants = [] } = useQuery({
    queryKey: ['tenants'],
    queryFn: getTenants,
    enabled: isSuperAdmin,
  })

  // Auto-select first tenant
  useEffect(() => {
    if (isSuperAdmin && tenants.length > 0 && !selectedTenantId) {
      setSelectedTenantId(tenants[0].id)
    }
  }, [tenants, isSuperAdmin, selectedTenantId])

  // Keep X-Tenant-Id header in sync
  useEffect(() => {
    if (isSuperAdmin) {
      setActiveTenantId(selectedTenantId || null)
    }
  }, [selectedTenantId, isSuperAdmin])

  const { data: devices = [], isLoading } = useQuery({
    queryKey: ['devices', selectedTenantId],
    queryFn: getDevices,
    enabled: isSuperAdmin ? !!selectedTenantId : true,
  })

  const register = useMutation({
    mutationFn: (d: RegisterDeviceRequest) => registerDevice(d),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['devices'] })
      setShowModal(false)
      setForm(emptyForm)
      if (data.mqttPassword) setNewDevicePwd(data.mqttPassword)
      setToast({ msg: 'Device registered successfully', type: 'success' })
    },
    onError: (e: Error) => setToast({ msg: e.message, type: 'error' }),
  })

  const deactivate = useMutation({
    mutationFn: (id: string) => deactivateDevice(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['devices'] })
      setToast({ msg: 'Device deactivated', type: 'success' })
    },
    onError: (e: Error) => setToast({ msg: e.message, type: 'error' }),
  })

  function field(key: keyof RegisterDeviceRequest, label: string, type = 'text', placeholder = '') {
    return (
      <Input
        label={label} type={type} placeholder={placeholder}
        value={String(form[key] ?? '')}
        onChange={e => setForm(prev => ({
          ...prev,
          [key]: type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value,
        }))}
        required
      />
    )
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    // For super-admin, include tenantId in the body
    const data = isSuperAdmin
      ? { ...form, tenantId: selectedTenantId }
      : form
    register.mutate(data)
  }

  return (
    <ToastProvider>
      <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-text-primary">Devices</h1>
            <p className="text-sm text-text-secondary font-mono mt-0.5">
              {devices.length} device{devices.length !== 1 ? 's' : ''} registered
            </p>
          </div>
          <Button onClick={() => setShowModal(true)}>
            <span className="text-lg leading-none">+</span> Register Device
          </Button>
        </div>

        {/* Super-admin: tenant context selector */}
        {isSuperAdmin && (
          <Card>
            <CardBody className="flex items-center gap-4 py-3">
              <span className="text-xs font-mono text-text-muted uppercase tracking-widest flex-shrink-0">
                Tenant:
              </span>
              <div className="flex gap-2 flex-wrap">
                {tenants.length === 0 ? (
                  <Spinner size="sm" />
                ) : (
                  tenants.map(t => (
                    <button
                      key={t.id}
                      onClick={() => setSelectedTenantId(t.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-mono border transition-all ${
                        selectedTenantId === t.id
                          ? 'bg-cyan/10 border-cyan/30 text-cyan'
                          : 'bg-bg-raised border-bg-border text-text-secondary hover:border-cyan/20 hover:text-text-primary'
                      }`}
                    >
                      {t.displayName}
                      <span className="ml-1.5 opacity-40">{t.slug}</span>
                    </button>
                  ))
                )}
              </div>
            </CardBody>
          </Card>
        )}

        {/* Table */}
        <Card>
          {isLoading ? (
            <div className="flex justify-center py-16"><Spinner /></div>
          ) : devices.length === 0 ? (
            <Empty message="No devices registered yet" />
          ) : (
            <Table>
              <Thead>
                <tr>
                  <Th>Device</Th>
                  <Th>Station</Th>
                  <Th>Location</Th>
                  <Th>Channels</Th>
                  <Th>Status</Th>
                  <Th>Created</Th>
                  <Th></Th>
                </tr>
              </Thead>
              <Tbody>
                {devices.map(d => (
                  <Tr key={d.id} onClick={() => navigate(`/devices/${d.id}`)}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-cyan/10 border border-cyan/20 flex items-center justify-center text-cyan text-xs font-bold font-mono flex-shrink-0">
                          {d.networkCode}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-text-primary">{d.name}</p>
                          <p className="text-xs font-mono text-text-muted">{d.serialNumber}</p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <span className="font-mono text-xs text-text-secondary">
                        {d.networkCode}_{d.stationCode}
                      </span>
                    </Td>
                    <Td>
                      <span className="font-mono text-xs text-text-secondary">
                        {d.latitude.toFixed(4)}, {d.longitude.toFixed(4)}
                        {d.altitude ? ` · ${d.altitude}m` : ''}
                      </span>
                    </Td>
                    <Td>
                      <ChannelBadges channels={d.channels} />
                    </Td>
                    <Td>
                      <span className={`text-xs px-2 py-0.5 rounded border font-mono ${statusColor(d.status)}`}>
                        {d.status}
                      </span>
                    </Td>
                    <Td>
                      <span className="text-xs font-mono text-text-muted">{formatDate(d.createdAt)}</span>
                    </Td>
                    <Td>
                      {d.status === 'Active' && (
                        <Button
                          variant="danger" size="sm"
                          loading={deactivate.isPending}
                          onClick={e => { e.stopPropagation(); deactivate.mutate(d.id) }}
                        >
                          Deactivate
                        </Button>
                      )}
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </Card>
      </div>

      {/* Register modal */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="Register New Device" size="lg">
        <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
          {/* Super-admin: show which tenant this will be registered to */}
          {isSuperAdmin && selectedTenantId && (
            <div className="col-span-2">
              <div className="rounded-lg border border-cyan/20 bg-cyan/5 px-3 py-2">
                <p className="text-xs font-mono text-text-muted">
                  Registering to: <span className="text-cyan font-semibold">
                    {tenants.find(t => t.id === selectedTenantId)?.displayName ?? selectedTenantId}
                  </span>
                </p>
              </div>
            </div>
          )}
          <div className="col-span-2">{field('name', 'Name', 'text', 'KONO Station BHZ')}</div>
          {field('serialNumber', 'Serial Number', 'text', 'SN-001')}
          {field('networkCode', 'Network Code', 'text', 'IU')}
          {field('stationCode', 'Station Code', 'text', 'KONO')}
          {field('altitude', 'Altitude (m)', 'number', '216')}
          {field('latitude', 'Latitude', 'number', '59.6491')}
          {field('longitude', 'Longitude', 'number', '9.5982')}
          <div className="col-span-2 flex justify-end gap-3 mt-2">
            <Button variant="ghost" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" loading={register.isPending}>Register</Button>
          </div>
        </form>
      </Modal>

      {/* MQTT password reveal */}
      <Modal open={!!newDevicePwd} onClose={() => setNewDevicePwd(null)} title="⚠️ Save MQTT Password">
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">
            This password is shown <span className="text-amber font-semibold">only once</span> and cannot be retrieved later.
          </p>
          <div className="rounded-lg bg-bg-base border border-amber/30 p-4">
            <p className="text-xs text-text-muted font-mono mb-1 uppercase tracking-widest">MQTT Password</p>
            <p className="font-mono text-amber text-sm break-all">{newDevicePwd}</p>
          </div>
          <p className="text-xs text-text-muted font-mono">
            Use this as the MQTT password when connecting your device.<br/>
            Username: device ID (visible in device detail)
          </p>
          <Button className="w-full" onClick={() => setNewDevicePwd(null)}>
            I've saved the password
          </Button>
        </div>
      </Modal>

      {toast && (
        <Toast
          message={toast.msg} type={toast.type}
          open={!!toast} onClose={() => setToast(null)}
        />
      )}
      <ToastViewport />
    </ToastProvider>
  )
}

// ── Channel Badges ────────────────────────────────────────────────────────────

function ChannelBadges({ channels }: { channels: Channel[] | undefined }) {
  if (!channels || channels.length === 0) {
    return <span className="text-xs font-mono text-text-muted italic">No channels</span>
  }

  return (
    <div className="flex gap-1 flex-wrap">
      {channels.map(ch => {
        const color = getChannelColor(ch.code)
        const isRecent = (Date.now() - new Date(ch.lastSeenAt).getTime()) < 60_000
        return (
          <span
            key={ch.code}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono border"
            style={{ color, backgroundColor: `${color}15`, borderColor: `${color}30` }}
            title={`${ch.code} · ${ch.sampleRate} Hz · Last: ${new Date(ch.lastSeenAt).toLocaleString()}`}
          >
            {isRecent && (
              <span className="w-1 h-1 rounded-full animate-pulse" style={{ backgroundColor: color }} />
            )}
            {ch.code}
          </span>
        )
      })}
    </div>
  )
}