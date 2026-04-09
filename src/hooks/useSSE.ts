import { useEffect, useRef, useState, useCallback } from 'react'
import type { SSEReadingEvent } from '../types'
import { getActiveTenantId } from '../api'

const MAX_PACKETS = 4000

export function useSSE(deviceId: string | null, channel?: string) {
  const [events, setEvents]       = useState<SSEReadingEvent[]>([])
  const [connected, setConnected] = useState(false)
  const bufferRef = useRef<SSEReadingEvent[]>([])
  const flushTimerRef = useRef<number | null>(null)

  const flush = useCallback(() => {
    if (bufferRef.current.length === 0) return
    const batch = bufferRef.current
    bufferRef.current = []
    setEvents(prev => {
      const next = [...prev, ...batch]
      return next.length > MAX_PACKETS ? next.slice(-MAX_PACKETS) : next
    })
  }, [])

  useEffect(() => {
    if (!deviceId) return

    const token = localStorage.getItem('sf_access_token')
    if (!token) return

    const ctrl = new AbortController()
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null

    const q = channel ? `?channel=${channel}` : ''
    const url = `/api/v1/devices/${deviceId}/readings/stream${q}`

    const timer = window.setInterval(flush, 250)
    flushTimerRef.current = timer

    ;(async () => {
      try {
        const headers: Record<string, string> = {
          Authorization: `Bearer ${token}`,
        }

        // Super-admin needs X-Tenant-Id header for tenant context
        const tenantId = getActiveTenantId()
        if (tenantId) {
          headers['X-Tenant-Id'] = tenantId
        }

        const res = await fetch(url, {
          headers,
          signal: ctrl.signal,
        })
        if (!res.ok || !res.body) return
        setConnected(true)

        reader = res.body.getReader()
        const dec = new TextDecoder()
        let buf = ''

        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          buf += dec.decode(value, { stream: true })
          const lines = buf.split('\n')
          buf = lines.pop() ?? ''

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue
            try {
              bufferRef.current.push(JSON.parse(line.slice(6)))
            } catch { /* skip malformed */ }
          }
        }
      } catch (e: unknown) {
        if ((e as Error).name !== 'AbortError') console.warn('SSE error', e)
      } finally {
        setConnected(false)
      }
    })()

    return () => {
      ctrl.abort()
      reader?.cancel()
      if (flushTimerRef.current) window.clearInterval(flushTimerRef.current)
      bufferRef.current = []
    }
  }, [deviceId, channel, flush])

  function clear() {
    bufferRef.current = []
    setEvents([])
  }

  return { events, connected, clear }
}