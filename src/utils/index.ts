import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('tr-TR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export function formatEpochMs(ms: number): string {
  return new Date(ms).toLocaleTimeString('tr-TR', {
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
}

export function statusColor(status: string): string {
  return status === 'Active'
    ? 'text-green bg-green/10 border-green/20'
    : 'text-text-secondary bg-bg-raised border-bg-border'
}

export function healthColor(status: string): string {
  if (status === 'Healthy')   return 'text-green'
  if (status === 'Degraded')  return 'text-amber'
  return 'text-red'
}
