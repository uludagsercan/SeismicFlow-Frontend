import type {
  LoginResponse, Tenant, CreateTenantRequest, TenantUser, AddUserRequest,
  Device, RegisterDeviceRequest, DeviceMqttCredentials, Channel, SeismicReading, ReadingPage, HealthResponse
} from '../types'

// ── Base ──────────────────────────────────────────────────────────────────────

const BASE = ''  // proxied via vite

// Stores the active tenant context for super-admin.
// Set by the UI when super-admin selects a tenant.
let _activeTenantId: string | null = null

export function setActiveTenantId(id: string | null) {
  _activeTenantId = id
}

export function getActiveTenantId(): string | null {
  return _activeTenantId
}

function getToken(): string | null {
  return localStorage.getItem('sf_access_token')
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> ?? {}),
  }
  if (token) headers['Authorization'] = `Bearer ${token}`

  // Super-admin: send X-Tenant-Id header for tenant context
  if (_activeTenantId) headers['X-Tenant-Id'] = _activeTenantId

  const res = await fetch(`${BASE}${path}`, { ...options, headers })

  if (!res.ok) {
    let err: { detail?: string; title?: string; error?: string } = {}
    try { err = await res.json() } catch { /* empty */ }
    throw new Error(err.detail ?? err.title ?? err.error ?? `HTTP ${res.status}`)
  }

  if (res.status === 204) return undefined as T
  return res.json()
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export async function login(username: string, password: string): Promise<LoginResponse> {
  const res = await fetch('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { detail?: string }).detail ?? 'Invalid credentials')
  }
  return res.json()
}

export async function refreshToken(token: string): Promise<LoginResponse> {
  const res = await fetch('/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: token }),
  })
  if (!res.ok) throw new Error('Token refresh failed')
  return res.json()
}

export async function registerUser(data: {
  username: string; email: string; firstName: string; lastName: string
  password: string; role: string; tenantId: string
}) {
  return request<{ userId: string; username: string; role: string }>('/auth/register', {
    method: 'POST', body: JSON.stringify(data),
  })
}

// ── Tenants ───────────────────────────────────────────────────────────────────

export async function getTenants(): Promise<Tenant[]> {
  return request<Tenant[]>('/api/v1/tenants')
}

export async function createTenant(data: CreateTenantRequest): Promise<Tenant> {
  return request<Tenant>('/api/v1/tenants', { method: 'POST', body: JSON.stringify(data) })
}

export async function getTenant(id: string): Promise<Tenant> {
  return request<Tenant>(`/api/v1/tenants/${id}`)
}

// ── Users ─────────────────────────────────────────────────────────────────────

export async function getTenantUsers(tenantId: string): Promise<TenantUser[]> {
  return request<TenantUser[]>(`/api/v1/tenants/${tenantId}/users`)
}

export async function addTenantUser(tenantId: string, data: AddUserRequest) {
  return request<{ userId: string }>(`/api/v1/tenants/${tenantId}/users`, {
    method: 'POST', body: JSON.stringify(data),
  })
}

export async function updateUserRole(tenantId: string, userId: string, role: string) {
  return request<void>(`/api/v1/tenants/${tenantId}/users/${userId}/roles`, {
    method: 'PUT', body: JSON.stringify({ role }),
  })
}

export async function deleteUser(tenantId: string, userId: string) {
  return request<void>(`/api/v1/tenants/${tenantId}/users/${userId}`, { method: 'DELETE' })
}

// ── Devices ───────────────────────────────────────────────────────────────────

export async function getDevices(): Promise<Device[]> {
  return request<Device[]>('/api/v1/devices')
}

export async function getDevice(id: string): Promise<Device> {
  return request<Device>(`/api/v1/devices/${id}`)
}

export async function registerDevice(data: RegisterDeviceRequest): Promise<Device> {
  return request<Device>('/api/v1/devices', { method: 'POST', body: JSON.stringify(data) })
}

export async function deactivateDevice(id: string): Promise<Device> {
  return request<Device>(`/api/v1/devices/${id}/deactivate`, { method: 'PATCH' })
}

export async function getDeviceMqttCredentials(id: string): Promise<DeviceMqttCredentials> {
  return request<DeviceMqttCredentials>(`/api/v1/devices/${id}/mqtt-credentials`)
}

// ── Channels ──────────────────────────────────────────────────────────────────

export async function getChannels(deviceId: string): Promise<Channel[]> {
  return request<Channel[]>(`/api/v1/devices/${deviceId}/channels`)
}

// ── Readings ──────────────────────────────────────────────────────────────────

export async function getReadings(
  deviceId: string,
  params: { from?: string; to?: string; channel?: string; limit?: number } = {}
): Promise<ReadingPage> {
  const q = new URLSearchParams()
  if (params.from)    q.set('from', params.from)
  if (params.to)      q.set('to', params.to)
  if (params.channel) q.set('channel', params.channel)
  if (params.limit)   q.set('limit', String(params.limit))
  return request<ReadingPage>(`/api/v1/devices/${deviceId}/readings?${q}`)
}

export async function getLatestReading(deviceId: string, channel?: string): Promise<SeismicReading | null> {
  try {
    const q = channel ? `?channel=${channel}` : ''
    return await request<SeismicReading>(`/api/v1/devices/${deviceId}/readings/latest${q}`)
  } catch {
    return null
  }
}

// ── Health ────────────────────────────────────────────────────────────────────

export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch('/health/ready')
  return res.json()
}