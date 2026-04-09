// ── Auth ──────────────────────────────────────────────────────────────────────
export interface LoginResponse {
  access_token:  string
  refresh_token: string
  expires_in:    number
  token_type:    string
}

export interface AuthUser {
  sub:       string
  username:  string
  email:     string
  roles:     string[]
  tenant_id: string | null
}

// ── Tenant ────────────────────────────────────────────────────────────────────
export interface Tenant {
  id:          string
  slug:        string
  displayName: string
  status:      'Active' | 'Inactive'
  dbName:      string
  dbHost:      string
  dbPort:      number
  createdAt:   string
  provisionedAt: string | null
}

export interface CreateTenantRequest {
  slug:        string
  displayName: string
  dbHost:      string
  dbPort:      number
}

// ── User ──────────────────────────────────────────────────────────────────────
export interface TenantUser {
  id:        string
  username:  string
  email:     string
  firstName: string
  lastName:  string
  roles:     string[]
}

export interface AddUserRequest {
  username:  string
  email:     string
  firstName: string
  lastName:  string
  password:  string
  role:      string
}

// ── Device ────────────────────────────────────────────────────────────────────
export interface Channel {
  code:        string
  sampleRate:  number
  firstSeenAt: string
  lastSeenAt:  string
}

export interface Device {
  id:           string
  serialNumber: string
  tenantId:     string
  name:         string
  latitude:     number
  longitude:    number
  altitude:     number
  networkCode:  string
  stationCode:  string
  status:       'Active' | 'Inactive'
  mqttPassword?: string
  createdAt:    string
  channels:     Channel[]
}

export interface RegisterDeviceRequest {
  serialNumber: string
  name:         string
  latitude:     number
  longitude:    number
  altitude:     number
  networkCode:  string
  stationCode:  string
  tenantId?:    string
}

export interface DeviceMqttCredentials {
  MQTT_DEVICE_ID:       string
  MQTT_DEVICE_PASSWORD: string
  MQTT_TENANT_ID:       string
}

// ── Reading ───────────────────────────────────────────────────────────────────
export interface SeismicReading {
  id:          string
  deviceId:    string
  channel:     string
  timestamp:   string
  sampleRate:  number
  sampleCount: number
  samples:     number[]
}

export interface ReadingPage {
  items: SeismicReading[]
  total: number
}

export interface SSEReadingEvent {
  deviceId:   string
  channel:    string
  timestamp:  number
  sampleRate: number
  samples:    number[]
}

// ── Health ────────────────────────────────────────────────────────────────────
export interface HealthEntry {
  status:   'Healthy' | 'Unhealthy' | 'Degraded'
  duration: string
}

export interface HealthResponse {
  status:  'Healthy' | 'Unhealthy' | 'Degraded'
  entries: Record<string, HealthEntry>
}

// ── API Error ─────────────────────────────────────────────────────────────────
export interface ApiError {
  type:    string
  title:   string
  status:  number
  detail:  string
  traceId: string
}