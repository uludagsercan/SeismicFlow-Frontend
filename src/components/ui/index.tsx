import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import * as ToastPrimitive from '@radix-ui/react-toast'
import { cn } from '../../utils'

// ── Button ────────────────────────────────────────────────────────────────────
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost' | 'danger' | 'outline'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
}

export function Button({
  variant = 'primary', size = 'md', loading, className, children, disabled, ...props
}: ButtonProps) {
  const base = 'inline-flex items-center justify-center gap-2 font-sans font-medium rounded-lg transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none'
  const variants = {
    primary: 'bg-cyan text-bg-base hover:bg-cyan/90 shadow-glow-sm hover:shadow-glow',
    ghost:   'text-text-secondary hover:text-text-primary hover:bg-bg-raised',
    danger:  'bg-red/10 text-red border border-red/20 hover:bg-red/20',
    outline: 'border border-bg-border text-text-primary hover:border-cyan/40 hover:text-cyan',
  }
  const sizes = { sm: 'px-3 py-1.5 text-sm', md: 'px-4 py-2 text-sm', lg: 'px-5 py-2.5 text-base' }
  return (
    <button
      className={cn(base, variants[variant], sizes[size], className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />}
      {children}
    </button>
  )
}

// ── Badge ─────────────────────────────────────────────────────────────────────
interface BadgeProps { label: string; variant?: 'active' | 'inactive' | 'cyan' | 'amber' }
export function Badge({ label, variant = 'cyan' }: BadgeProps) {
  const variants = {
    active:   'text-green bg-green/10 border-green/20',
    inactive: 'text-text-secondary bg-bg-raised border-bg-border',
    cyan:     'text-cyan bg-cyan/10 border-cyan/20',
    amber:    'text-amber bg-amber/10 border-amber/20',
  }
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-mono rounded border', variants[variant])}>
      <span className={cn('w-1.5 h-1.5 rounded-full',
        variant === 'active' ? 'bg-green animate-pulse-slow' :
        variant === 'inactive' ? 'bg-text-muted' :
        variant === 'amber' ? 'bg-amber' : 'bg-cyan')} />
      {label}
    </span>
  )
}

// ── Card ──────────────────────────────────────────────────────────────────────
interface CardProps { className?: string; children: React.ReactNode; glow?: boolean }
export function Card({ className, children, glow }: CardProps) {
  return (
    <div className={cn(
      'rounded-xl border border-bg-border bg-bg-surface shadow-panel',
      glow && 'border-cyan/20 shadow-glow-sm',
      className
    )}>
      {children}
    </div>
  )
}

export function CardHeader({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('flex items-center justify-between px-5 py-4 border-b border-bg-border', className)}>{children}</div>
}

export function CardBody({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('p-5', className)}>{children}</div>
}

// ── Input ─────────────────────────────────────────────────────────────────────
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> { label?: string; error?: string }
export function Input({ label, error, className, ...props }: InputProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-xs font-medium text-text-secondary uppercase tracking-widest">{label}</label>}
      <input
        className={cn(
          'bg-bg-raised border border-bg-border rounded-lg px-3 py-2 text-sm text-text-primary font-mono',
          'placeholder:text-text-muted outline-none transition-all',
          'focus:border-cyan/50 focus:ring-1 focus:ring-cyan/20',
          error && 'border-red/50',
          className
        )}
        {...props}
      />
      {error && <span className="text-xs text-red">{error}</span>}
    </div>
  )
}

// ── Select ────────────────────────────────────────────────────────────────────
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  options: { value: string; label: string }[]
}
export function Select({ label, options, className, ...props }: SelectProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-xs font-medium text-text-secondary uppercase tracking-widest">{label}</label>}
      <select
        className={cn(
          'bg-bg-raised border border-bg-border rounded-lg px-3 py-2 text-sm text-text-primary font-mono',
          'outline-none focus:border-cyan/50 cursor-pointer',
          className
        )}
        {...props}
      >
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

// ── Modal ─────────────────────────────────────────────────────────────────────
interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg'
}
export function Modal({ open, onClose, title, children, size = 'md' }: ModalProps) {
  const sizes = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-2xl' }
  return (
    <DialogPrimitive.Root open={open} onOpenChange={v => !v && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 animate-fade-in" />
        <DialogPrimitive.Content className={cn(
          'fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full px-4',
          sizes[size], 'animate-slide-up'
        )}>
          <Card glow>
            <CardHeader>
              <DialogPrimitive.Title className="text-base font-semibold text-text-primary">
                {title}
              </DialogPrimitive.Title>
              <button onClick={onClose} className="text-text-muted hover:text-text-primary transition-colors">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M12 4L4 12M4 4l8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              </button>
            </CardHeader>
            <CardBody>{children}</CardBody>
          </Card>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

// ── Toast ─────────────────────────────────────────────────────────────────────
export const ToastProvider = ToastPrimitive.Provider
export const ToastViewport = () => (
  <ToastPrimitive.Viewport className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80" />
)

interface ToastProps { message: string; type?: 'success' | 'error' | 'info'; open: boolean; onClose: () => void }
export function Toast({ message, type = 'info', open, onClose }: ToastProps) {
  const colors = {
    success: 'border-green/30 bg-green/10 text-green',
    error:   'border-red/30 bg-red/10 text-red',
    info:    'border-cyan/30 bg-cyan/10 text-cyan',
  }
  return (
    <ToastPrimitive.Root open={open} onOpenChange={v => !v && onClose()} duration={3000}>
      <ToastPrimitive.Description className={cn(
        'rounded-lg border px-4 py-3 text-sm font-mono shadow-panel', colors[type]
      )}>
        {message}
      </ToastPrimitive.Description>
    </ToastPrimitive.Root>
  )
}

// ── Table ─────────────────────────────────────────────────────────────────────
export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full text-sm">{children}</table>
    </div>
  )
}
export function Thead({ children }: { children: React.ReactNode }) {
  return <thead className="border-b border-bg-border">{children}</thead>
}
export function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return <th className={cn('px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-widest', className)}>{children}</th>
}
export function Tbody({ children }: { children: React.ReactNode }) {
  return <tbody className="divide-y divide-bg-border">{children}</tbody>
}
export function Tr({ children, className, onClick }: { children: React.ReactNode; className?: string; onClick?: () => void }) {
  return <tr className={cn('transition-colors', onClick && 'cursor-pointer hover:bg-bg-raised', className)} onClick={onClick}>{children}</tr>
}
export function Td({ children, className }: { children: React.ReactNode; className?: string }) {
  return <td className={cn('px-4 py-3 text-text-primary', className)}>{children}</td>
}

// ── Spinner ───────────────────────────────────────────────────────────────────
export function Spinner({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const sizes = { sm: 'w-4 h-4', md: 'w-6 h-6', lg: 'w-8 h-8' }
  return (
    <div className={cn('border-2 border-bg-border border-t-cyan rounded-full animate-spin', sizes[size])} />
  )
}

// ── Empty State ───────────────────────────────────────────────────────────────
export function Empty({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-text-muted">
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
        <rect x="8" y="8" width="24" height="24" rx="4" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 2"/>
        <path d="M16 20h8M20 16v8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
      <span className="text-sm font-mono">{message}</span>
    </div>
  )
}
