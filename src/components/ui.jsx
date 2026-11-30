import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { X, Loader2 } from 'lucide-react'

export const cx = (...a) => a.filter(Boolean).join(' ')

const BTN = {
  primary: 'bg-emerald-500 text-white shadow-[0_4px_0_#059669] hover:bg-emerald-400 active:translate-y-1 active:shadow-none',
  secondary: 'bg-white text-slate-700 ring-2 ring-slate-200 shadow-[0_4px_0_#e2e8f0] hover:bg-slate-50 active:translate-y-1 active:shadow-none',
  danger: 'bg-rose-500 text-white shadow-[0_4px_0_#e11d48] hover:bg-rose-400 active:translate-y-1 active:shadow-none',
  sun: 'bg-amber-400 text-amber-950 shadow-[0_4px_0_#d97706] hover:bg-amber-300 active:translate-y-1 active:shadow-none',
  violet: 'bg-violet-500 text-white shadow-[0_4px_0_#7c3aed] hover:bg-violet-400 active:translate-y-1 active:shadow-none',
  ghost: 'bg-transparent text-slate-600 hover:bg-slate-100',
  soft: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
}
const SIZE = {
  sm: 'h-9 px-3 text-sm rounded-xl gap-1.5',
  md: 'h-12 px-5 text-base rounded-2xl gap-2',
  lg: 'h-16 px-7 text-xl rounded-2xl gap-2.5 font-display',
  icon: 'h-10 w-10 rounded-xl',
}

export function Button({ variant = 'primary', size = 'md', className, loading, disabled, children, ...props }) {
  return (
    <button
      className={cx(
        'inline-flex items-center justify-center font-semibold transition-all duration-100 select-none',
        'disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300',
        BTN[variant], SIZE[size], className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="animate-spin" size={20} /> : children}
    </button>
  )
}

export function Card({ className, children, ...p }) {
  return <div className={cx('bg-white rounded-3xl shadow-sm ring-1 ring-slate-900/5', className)} {...p}>{children}</div>
}

export function Badge({ className, children }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold', className)}>{children}</span>
}

export function Spinner({ label = '불러오는 중…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-500">
      <div className="text-5xl animate-float">🌱</div>
      <p className="font-display text-lg">{label}</p>
    </div>
  )
}

export function Modal({ open, onClose, title, children, size = 'md', hideClose, className }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  const w = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size]
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-sm p-0 sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div role="dialog" aria-modal="true" className={cx('relative w-full bg-white rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl animate-slide-up max-h-[92vh] overflow-y-auto scroll-thin', w, className)}>
        {(title || !hideClose) && (
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-white/95 backdrop-blur px-6 pt-5 pb-3 rounded-t-[2rem]">
            <h2 className="font-display text-2xl text-slate-800">{title}</h2>
            {!hideClose && (
              <button onClick={onClose} aria-label="닫기" className="h-11 w-11 shrink-0 grid place-items-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600">
                <X size={22} />
              </button>
            )}
          </div>
        )}
        <div className="px-6 pb-6">{children}</div>
      </div>
    </div>
  )
}

export function Field({ label, hint, children, className }) {
  return (
    <label className={cx('block', className)}>
      {label && <span className="mb-1.5 block text-sm font-bold text-slate-600">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  )
}

export const inputCls = 'w-full h-12 rounded-2xl border-2 border-slate-200 bg-white px-4 text-base outline-none transition focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100 placeholder:text-slate-300'

export function Input(props) {
  return <input {...props} className={cx(inputCls, props.className)} />
}

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx('relative h-7 w-12 shrink-0 rounded-full transition', checked ? 'bg-emerald-500' : 'bg-slate-300', disabled && 'opacity-50')}
    >
      <span className={cx('absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
    </button>
  )
}

export function ProgressBar({ value, className, barClass = 'from-emerald-400 to-lime-400', height = 'h-4' }) {
  return (
    <div className={cx('w-full overflow-hidden rounded-full bg-slate-100', height, className)}>
      <div className={cx('h-full rounded-full bg-gradient-to-r transition-all duration-700 ease-out', barClass)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

export function Empty({ emoji = '🍃', title, desc, children }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      <div className="text-6xl mb-3">{emoji}</div>
      <p className="font-display text-xl text-slate-700">{title}</p>
      {desc && <p className="mt-1 text-slate-500">{desc}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}

// ── 토스트
const ToastCtx = createContext(() => {})
export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((msg, type = 'ok') => {
    const id = Math.random()
    setItems((x) => [...x, { id, msg, type }])
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 2800)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4">
        {items.map((t) => (
          <div key={t.id} className={cx('animate-pop rounded-2xl px-5 py-3 font-bold shadow-lg', t.type === 'error' ? 'bg-rose-500 text-white' : 'bg-slate-800 text-white')}>
            {t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
export const useToast = () => useContext(ToastCtx)

// ── 색종이(Confetti)
export function Confetti({ count = 60, emojis }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.2,
        dur: 2.4 + Math.random() * 2.2,
        size: 10 + Math.random() * 14,
        color: ['#f472b6', '#facc15', '#34d399', '#60a5fa', '#a78bfa', '#fb923c'][i % 6],
        emoji: emojis ? emojis[i % emojis.length] : null,
        round: Math.random() > 0.5,
      })),
    [count, emojis],
  )
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 animate-fall"
          style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, fontSize: p.size * 1.6 }}
        >
          {p.emoji || <span className={cx('block', p.round ? 'rounded-full' : 'rounded-sm')} style={{ width: p.size, height: p.size * 0.6, background: p.color }} />}
        </span>
      ))}
    </div>
  )
}

export function authErrorMessage(e) {
  const code = e?.code || e?.message || ''
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return '이메일 또는 비밀번호가 맞지 않아요.'
  if (code.includes('email-already-in-use')) return '이미 가입된 이메일이에요. 로그인해 주세요.'
  if (code.includes('weak-password')) return '비밀번호는 6자 이상이어야 해요.'
  if (code.includes('invalid-email')) return '이메일 형식을 확인해 주세요.'
  if (code.includes('popup-closed')) return '로그인 창이 닫혔어요.'
  if (code.includes('permission-denied')) return '권한이 없어요. Firestore 보안 규칙을 확인해 주세요.'
  return e?.message || '문제가 생겼어요. 다시 시도해 주세요.'
}
