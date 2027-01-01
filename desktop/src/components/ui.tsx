import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useShell, useStore } from '../store'
import { cn } from '../lib'

/* ───────────────────────── 图标 ───────────────────────── */

export function Icon({
  name,
  size = 24,
  className,
  filled = false,
  style,
}: {
  name: string
  size?: number
  className?: string
  filled?: boolean
  style?: CSSProperties
}) {
  return (
    <span
      className={cn('material-symbols-rounded em-icon', className)}
      aria-hidden="true"
      style={{
        fontSize: size,
        width: size,
        height: size,
        fontVariationSettings: filled ? "'FILL' 1, 'wght' 500, 'GRAD' 0, 'opsz' 24" : undefined,
        ...style,
      }}
    >
      {name}
    </span>
  )
}

/* ───────────────────────── Material Web 按钮封装 ───────────────────────── */

export type ButtonVariant = 'filled' | 'outlined' | 'text' | 'tonal'

export function Button({
  variant = 'filled',
  icon,
  iconPosition = 'leading',
  children,
  onClick,
  disabled,
  grow,
  className,
  style,
  ariaLabel,
}: {
  variant?: ButtonVariant
  icon?: string
  iconPosition?: 'leading' | 'trailing'
  children: ReactNode
  onClick?: (e: ReactMouseEvent<HTMLElement>) => void
  disabled?: boolean
  grow?: boolean
  className?: string
  style?: CSSProperties
  ariaLabel?: string
}) {
  const Tag = (
    {
      filled: 'md-filled-button',
      outlined: 'md-outlined-button',
      text: 'md-text-button',
      tonal: 'md-filled-tonal-button',
    } as const
  )[variant]
  const iconNode = icon ? (
    <span slot="icon" className="btn-icon-slot">
      <Icon name={icon} size={20} />
    </span>
  ) : null
  return (
    <Tag
      className={cn('em-button', grow && 'grow', className)}
      onClick={onClick}
      disabled={disabled || undefined}
      aria-label={ariaLabel}
      style={style}
    >
      {icon && iconPosition === 'leading' ? iconNode : null}
      {children}
      {icon && iconPosition === 'trailing' ? iconNode : null}
    </Tag>
  )
}

export function IconButton({
  icon,
  label,
  onClick,
  size = 'm',
  disabled,
  selected,
  className,
  style,
}: {
  icon: string
  label: string
  onClick?: (e: ReactMouseEvent<HTMLElement>) => void
  size?: 'xs' | 's' | 'appbar' | 'm'
  disabled?: boolean
  selected?: boolean
  className?: string
  style?: CSSProperties
}) {
  return (
    <md-icon-button
      className={cn('em-icon-button', `ib-${size}`, className)}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled || undefined}
      selected={selected || undefined}
      style={style}
    >
      <Icon name={icon} size={24} filled={!!selected} />
    </md-icon-button>
  )
}

/* ───────────────────────── 标签片 ───────────────────────── */

export function Chip({
  children,
  icon,
  selected,
  error,
  className,
}: {
  children: ReactNode
  icon?: string
  selected?: boolean
  error?: boolean
  className?: string
}) {
  return (
    <span className={cn('chip', selected && 'is-selected', error && 'is-error', className)}>
      {icon ? <Icon name={icon} size={18} /> : selected ? <Icon name="check" size={18} /> : null}
      <span className="chip-label">{children}</span>
    </span>
  )
}

export function ChipGroup({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={cn('chip-group', className)} style={style}>
      {children}
    </div>
  )
}

export function FilterChip({
  label,
  selected,
  onClick,
  className,
  disabled,
}: {
  label: string
  selected?: boolean
  onClick?: () => void
  className?: string
  disabled?: boolean
}) {
  return (
    <md-filter-chip
      className={cn('em-filter-chip', className)}
      selected={selected || undefined}
      disabled={disabled || undefined}
      onClick={onClick}
    >
      {label}
    </md-filter-chip>
  )
}

export function ButtonGroup({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={cn('btn-group', className)} style={style} role="group">
      {children}
    </div>
  )
}

/* ───────────────────────── 文本输入框 ───────────────────────── */

type MdTextFieldEl = HTMLElement & {
  value: string
  error: boolean
  disabled: boolean
  required: boolean
  label: string
  placeholder: string
  supportingText: string
  type: string
  rows: number
  minLength: number
  maxLength: number
}

export interface TextFieldProps {
  variant?: 'filled' | 'outlined'
  label?: string
  value: string
  onValueChange?: (value: string) => void
  supportingText?: string
  leadingIcon?: string
  trailingIcon?: string
  onTrailingClick?: () => void
  trailingLabel?: string
  placeholder?: string
  type?: 'text' | 'password' | 'email' | 'number' | 'date' | 'url'
  textarea?: boolean
  rows?: number
  error?: boolean
  errorText?: string
  disabled?: boolean
  required?: boolean
  minLength?: number
  maxLength?: number
  className?: string
  style?: CSSProperties
  ariaLabel?: string
  autoFocus?: boolean
  onKeyDown?: (e: KeyboardEvent) => void
  onBlur?: () => void
}

export function TextField({
  variant = 'outlined',
  label,
  value,
  onValueChange,
  supportingText,
  leadingIcon,
  trailingIcon,
  onTrailingClick,
  trailingLabel,
  placeholder,
  type = 'text',
  textarea = false,
  rows = 1,
  error = false,
  errorText,
  disabled = false,
  required = false,
  minLength,
  maxLength,
  className,
  style,
  ariaLabel,
  autoFocus,
  onKeyDown,
  onBlur,
}: TextFieldProps) {
  const ref = useRef<MdTextFieldEl | null>(null)
  const cbRef = useRef({ onValueChange, onKeyDown, onBlur })
  cbRef.current = { onValueChange, onKeyDown, onBlur }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const handleInput = () => cbRef.current.onValueChange?.(el.value)
    const handleKey = (e: Event) => cbRef.current.onKeyDown?.(e as KeyboardEvent)
    const handleBlur = () => cbRef.current.onBlur?.()
    el.addEventListener('input', handleInput)
    el.addEventListener('keydown', handleKey)
    el.addEventListener('blur', handleBlur, true)
    return () => {
      el.removeEventListener('input', handleInput)
      el.removeEventListener('keydown', handleKey)
      el.removeEventListener('blur', handleBlur, true)
    }
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (el.value !== value) el.value = value
  }, [value])

  const support = error ? errorText ?? supportingText : supportingText

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.error = error
    el.disabled = disabled
    el.required = required
    if (label !== undefined) el.label = label
    if (placeholder !== undefined) el.placeholder = placeholder
    if (support !== undefined) el.supportingText = support
    else el.supportingText = ''
    if (textarea) el.rows = rows
  }, [error, disabled, required, label, placeholder, support, textarea, rows])

  useEffect(() => {
    if (autoFocus) {
      const t = window.setTimeout(() => ref.current?.focus(), 60)
      return () => window.clearTimeout(t)
    }
  }, [autoFocus])

  const Tag = variant === 'filled' ? 'md-filled-text-field' : 'md-outlined-text-field'

  return (
    <Tag
      ref={ref as never}
      className={cn('em-text-field', className)}
      style={style}
      label={label}
      placeholder={placeholder}
      supporting-text={support}
      error={error || undefined}
      disabled={disabled || undefined}
      required={required || undefined}
      type={textarea ? 'textarea' : type}
      rows={textarea ? rows : undefined}
      minlength={minLength}
      maxlength={maxLength}
      aria-label={ariaLabel ?? (label ? undefined : placeholder)}
      autocomplete="off"
    >
      {leadingIcon ? (
        <span slot="leading-icon" className="tf-icon-slot">
          <Icon name={leadingIcon} size={24} />
        </span>
      ) : null}
      {trailingIcon ? (
        <button
          slot="trailing-icon"
          type="button"
          className="tf-trailing-btn"
          aria-label={trailingLabel ?? '清除'}
          tabIndex={-1}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onTrailingClick?.()
          }}
        >
          <Icon name={trailingIcon} size={24} />
        </button>
      ) : null}
    </Tag>
  )
}

export function SearchBar({
  value,
  onValueChange,
  placeholder,
  className,
  style,
}: {
  value: string
  onValueChange: (v: string) => void
  placeholder: string
  className?: string
  style?: CSSProperties
}) {
  return (
    <TextField
      variant="filled"
      className={cn('search-field', className)}
      style={style}
      value={value}
      onValueChange={onValueChange}
      placeholder={placeholder}
      leadingIcon="search"
      trailingIcon={value ? 'close' : undefined}
      onTrailingClick={() => onValueChange('')}
      trailingLabel="清除搜索"
      ariaLabel={placeholder}
    />
  )
}

/* ───────────────────────── 开关与进度 ───────────────────────── */

type MdSwitchEl = HTMLElement & { selected: boolean }

export function Switch({
  checked,
  onCheckedChange,
  label,
}: {
  checked: boolean
  onCheckedChange: (v: boolean) => void
  label: string
}) {
  const ref = useRef<MdSwitchEl | null>(null)
  const cbRef = useRef(onCheckedChange)
  cbRef.current = onCheckedChange
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const handler = () => cbRef.current(el.selected)
    el.addEventListener('change', handler)
    return () => el.removeEventListener('change', handler)
  }, [])
  useEffect(() => {
    const el = ref.current
    if (el && el.selected !== checked) el.selected = checked
  }, [checked])
  return <md-switch ref={ref as never} className="em-switch" selected={checked || undefined} aria-label={label} />
}

export function LinearProgress({
  value,
  error,
  className,
  label,
}: {
  value: number
  error?: boolean
  className?: string
  label?: string
}) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div
      className={cn('linear-progress', error && 'is-error', className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
      aria-label={label}
    >
      <span className="linear-progress-bar" style={{ width: `${v}%` }} />
    </div>
  )
}

/* ───────────────────────── 列表与卡片 ───────────────────────── */

export function StackList({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={cn('stack-list', className)} style={style} role="list">
      {children}
    </div>
  )
}

export function ListRow({
  icon,
  iconTone = 'primary',
  title,
  subtitle,
  subtitleTone = 'default',
  wrapSubtitle = false,
  onClick,
  trailing,
  trailingAction,
  selected,
  className,
  ariaLabel,
}: {
  icon?: string
  iconTone?: 'primary' | 'error' | 'plain' | 'secondary' | 'tertiary'
  title: ReactNode
  subtitle?: ReactNode
  subtitleTone?: 'default' | 'error' | 'success'
  wrapSubtitle?: boolean
  onClick?: () => void
  trailing?: ReactNode
  trailingAction?: ReactNode
  selected?: boolean
  className?: string
  ariaLabel?: string
}) {
  const content = (
    <>
      {icon ? (
        <span className={cn('row-icon', `tone-${iconTone}`)}>
          <Icon name={icon} size={24} />
        </span>
      ) : null}
      <span className="row-text">
        <span className="row-title">{title}</span>
        {subtitle ? (
          <span className={cn('row-sub', wrapSubtitle && 'is-wrap', subtitleTone !== 'default' && `sub-${subtitleTone}`)}>
            {subtitle}
          </span>
        ) : null}
      </span>
      {trailing ? <span className="row-trailing">{trailing}</span> : null}
    </>
  )
  return (
    <div
      className={cn(
        'list-row',
        onClick && 'is-clickable',
        !!trailingAction && 'has-action',
        !!trailingAction && !trailing && 'no-trailing',
        selected && 'is-selected',
        className,
      )}
      role="listitem"
    >
      {onClick ? (
        <button type="button" className="row-main pressable" onClick={onClick} aria-label={ariaLabel}>
          {content}
        </button>
      ) : (
        <div className="row-main">{content}</div>
      )}
      {trailingAction ? <div className="row-action">{trailingAction}</div> : null}
    </div>
  )
}

export function Chevron() {
  return <Icon name="chevron_right" size={24} className="row-chevron" />
}

export function FilledCard({
  title,
  body,
  height,
  onClick,
  className,
  children,
  trailing,
  ariaLabel,
}: {
  title?: ReactNode
  body?: ReactNode
  height?: number
  onClick?: () => void
  className?: string
  children?: ReactNode
  trailing?: ReactNode
  ariaLabel?: string
}) {
  const style: CSSProperties = height ? { minHeight: `${height}px` } : {}
  const inner = (
    <>
      {title || trailing ? (
        <div className="filled-card-head">
          {title ? <h3 className="filled-card-title">{title}</h3> : <span />}
          {trailing}
        </div>
      ) : null}
      {body ? <p className="filled-card-body">{body}</p> : null}
      {children}
    </>
  )
  if (onClick) {
    return (
      <button type="button" className={cn('filled-card pressable is-clickable', className)} style={style} onClick={onClick} aria-label={ariaLabel}>
        {inner}
      </button>
    )
  }
  return (
    <section className={cn('filled-card', className)} style={style}>
      {inner}
    </section>
  )
}

export function EmptyState({
  icon = 'inbox',
  title,
  description,
  action,
  className,
}: {
  icon?: string
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('empty-state', className)} role="status">
      <span className="empty-icon">
        <Icon name={icon} size={32} />
      </span>
      <div className="empty-title">{title}</div>
      {description ? <div className="empty-desc">{description}</div> : null}
      {action ? <div className="empty-action">{action}</div> : null}
    </div>
  )
}

/* ───────────────────────── 顶部应用栏与页面骨架 ───────────────────────── */

export function TopAppBar({
  title,
  actions,
  brand = false,
  leading,
}: {
  title: string
  actions?: ReactNode
  brand?: boolean
  leading?: ReactNode
}) {
  const { scrolled } = useShell()
  return (
    <header className={cn('top-app-bar', scrolled && 'is-scrolled')}>
      {leading}
      {brand ? (
        <span className="app-bar-brand" aria-hidden="true">
          <Icon name="auto_awesome" size={22} filled />
        </span>
      ) : null}
      <h1 className="app-bar-title">{title}</h1>
      <div className="app-bar-actions">{actions}</div>
    </header>
  )
}

export function Page({
  title,
  actions,
  children,
  brand,
}: {
  title: string
  actions?: ReactNode
  children: ReactNode
  brand?: boolean
}) {
  const { route } = useStore()
  const anim =
    route.dir === 'back'
      ? route.mode === 'slide'
        ? 'anim-slide-back'
        : 'anim-fade-back'
      : route.mode === 'slide'
        ? 'anim-slide'
        : 'anim-fade'
  return (
    <>
      <TopAppBar title={title} actions={actions} brand={brand} />
      <div className={cn('page', anim)}>{children}</div>
    </>
  )
}

/* ───────────────────────── 对话框 ───────────────────────── */

function useModalBehavior(open: boolean, onClose: () => void, panelRef: { current: HTMLDivElement | null }) {
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = window.setTimeout(() => {
      const panel = panelRef.current
      if (!panel) return
      const focusable = panel.querySelector<HTMLElement>(
        'input:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      ;(focusable ?? panel).focus({ preventScroll: true })
    }, 30)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
      if (e.key === 'Tab' && panelRef.current) {
        const nodes = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null)
        if (nodes.length === 0) return
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(t)
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      if (prev && typeof prev.focus === 'function') prev.focus({ preventScroll: true })
    }
  }, [open, onClose, panelRef])
}

export function Modal({
  open,
  title,
  icon,
  children,
  actions,
  onClose,
  size = 'md',
  dismissable = true,
}: {
  open: boolean
  title: ReactNode
  icon?: string
  children: ReactNode
  actions?: ReactNode
  onClose: () => void
  size?: 'sm' | 'md' | 'lg'
  dismissable?: boolean
}) {
  const panelRef = useRef<HTMLDivElement | null>(null)
  const titleId = useId()
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const stableClose = useCallback(() => closeRef.current(), [])
  useModalBehavior(open, stableClose, panelRef)
  if (!open) return null
  return createPortal(
    <div
      className="modal-scrim"
      onMouseDown={(e) => {
        if (dismissable && e.target === e.currentTarget) stableClose()
      }}
    >
      <div
        ref={panelRef}
        className={cn('modal-panel', `modal-${size}`)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div className="modal-head-text">
            {icon ? (
              <span className="modal-icon">
                <Icon name={icon} size={24} />
              </span>
            ) : null}
            <h2 id={titleId} className="modal-title">
              {title}
            </h2>
          </div>
          {dismissable ? <IconButton icon="close" label="关闭" size="s" onClick={stableClose} /> : null}
        </div>
        <div className="modal-content">{children}</div>
        {actions ? <div className="modal-actions">{actions}</div> : null}
      </div>
    </div>,
    document.body,
  )
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = '确认',
  cancelLabel = '取消',
  danger = false,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      size="sm"
      actions={
        <>
          <Button variant="text" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button variant="filled" className={danger ? 'btn-danger' : undefined} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="confirm-message">{message}</div>
    </Modal>
  )
}

/* ───────────────────────── 行操作菜单 ───────────────────────── */

export interface MenuItem {
  label: string
  icon?: string
  danger?: boolean
  disabled?: boolean
  onSelect: () => void
}

export function Menu({
  anchor,
  items,
  onClose,
  width = 216,
}: {
  anchor: { top: number; bottom: number; left: number; right: number } | null
  items: MenuItem[]
  onClose: () => void
  width?: number
}) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 8, top: 8 })
  useLayoutEffect(() => {
    if (!anchor) return
    const height = ref.current?.offsetHeight ?? items.length * 48 + 16
    const left = Math.max(8, Math.min(anchor.right - width, window.innerWidth - width - 8))
    const top = Math.max(8, Math.min(anchor.bottom + 6, window.innerHeight - height - 8))
    setPos({ left, top })
  }, [anchor, items.length, width])
  useEffect(() => {
    if (!anchor) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [anchor, onClose])
  if (!anchor) return null
  return createPortal(
    <>
      <div className="menu-scrim" onMouseDown={onClose} />
      <div ref={ref} className="menu-panel" style={{ left: pos.left, top: pos.top, width }} role="menu">
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            className={cn('menu-item', item.danger && 'is-danger')}
            disabled={item.disabled}
            onClick={() => {
              onClose()
              item.onSelect()
            }}
          >
            {item.icon ? <Icon name={item.icon} size={20} /> : null}
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </>,
    document.body,
  )
}

export function anchorFromEvent(e: ReactMouseEvent<HTMLElement>): { top: number; bottom: number; left: number; right: number } {
  const r = e.currentTarget.getBoundingClientRect()
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }
}

/* ───────────────────────── 消息条 ───────────────────────── */

export function SnackbarHost() {
  const { snack, dismissSnack } = useStore()
  if (!snack) return null
  return (
    <div className="snackbar" role="status" aria-live="polite" key={snack.id}>
      <span className={cn('snackbar-text', snack.tone === 'error' && 'snack-error')}>{snack.message}</span>
      {snack.actionLabel ? (
        <button
          type="button"
          className="snackbar-action"
          onClick={() => {
            const fn = snack.onAction
            dismissSnack()
            fn?.()
          }}
        >
          {snack.actionLabel}
        </button>
      ) : null}
    </div>
  )
}

/* ───────────────────────── 小组件：带返回/空状态用的副标题 ───────────────────────── */

export function SectionHeading({
  children,
  size = 'md',
  className,
  style,
}: {
  children: ReactNode
  size?: 'sm' | 'md' | 'lg'
  className?: string
  style?: CSSProperties
}) {
  return (
    <h2 className={cn('section-heading', `sh-${size}`, className)} style={style}>
      {children}
    </h2>
  )
}

export function Hint({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('hint-text', className)}>{children}</p>
}

