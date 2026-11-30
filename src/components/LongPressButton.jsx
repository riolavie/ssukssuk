import { useEffect, useRef, useState } from 'react'
import { Fingerprint, Check } from 'lucide-react'
import { HOLD_MS } from '../lib/config'
import { cx } from './ui'

/**
 * 2.5초 꾹 누르기 버튼 — 손을 떼면 0%로 초기화된다.
 * 마우스·터치·펜(pointer events)과 키보드(스페이스/엔터 길게)를 모두 지원.
 */
export function LongPressButton({ onComplete, disabled, color = '#22c55e', label = '꾹 눌러서 인증하기', duration = HOLD_MS }) {
  const [progress, setProgress] = useState(0)
  const [done, setDone] = useState(false)
  const [released, setReleased] = useState(false)
  const raf = useRef(0)
  const start = useRef(0)
  const holding = useRef(false)

  const stop = (byUser) => {
    if (!holding.current) return
    holding.current = false
    cancelAnimationFrame(raf.current)
    if (!done) {
      if (byUser && progress > 0.05) setReleased(true)
      setProgress(0)
    }
  }

  const tick = () => {
    const p = Math.min(1, (performance.now() - start.current) / duration)
    setProgress(p)
    if (p >= 1) {
      holding.current = false
      setDone(true)
      try { navigator.vibrate?.(80) } catch { /* 무시 */ }
      onComplete?.()
      return
    }
    raf.current = requestAnimationFrame(tick)
  }

  const begin = () => {
    if (disabled || done || holding.current) return
    holding.current = true
    setReleased(false)
    start.current = performance.now()
    try { navigator.vibrate?.(15) } catch { /* 무시 */ }
    raf.current = requestAnimationFrame(tick)
  }

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const R = 74
  const CIRC = 2 * Math.PI * R
  const secLeft = Math.max(0, ((1 - progress) * duration) / 1000).toFixed(1)

  return (
    <div className="flex flex-col items-center gap-3 no-select">
      <button
        type="button"
        disabled={disabled}
        aria-label={`${label} (${duration / 1000}초 동안 누르고 있기)`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); begin() }}
        onPointerUp={() => stop(true)}
        onPointerCancel={() => stop(true)}
        onLostPointerCapture={() => stop(true)}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); begin() } }}
        onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') stop(true) }}
        className={cx(
          'relative grid h-44 w-44 place-items-center rounded-full outline-none transition-transform touch-none',
          'focus-visible:ring-8 focus-visible:ring-emerald-200',
          disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer',
          progress > 0 && !done && 'scale-95',
        )}
        style={{ touchAction: 'none' }}
      >
        <svg className="absolute inset-0 -rotate-90" viewBox="0 0 176 176" aria-hidden>
          <circle cx="88" cy="88" r={R} fill="none" stroke="#e2e8f0" strokeWidth="14" />
          <circle
            cx="88" cy="88" r={R} fill="none" stroke={color} strokeWidth="14" strokeLinecap="round"
            strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - progress)}
          />
        </svg>
        <span
          className={cx('relative grid h-32 w-32 place-items-center rounded-full text-white shadow-lg transition-colors')}
          style={{ background: done ? '#16a34a' : color, boxShadow: `0 6px 0 rgba(0,0,0,.15), 0 0 ${progress * 40}px ${color}` }}
        >
          {done ? (
            <Check size={64} strokeWidth={3} className="animate-pop" />
          ) : progress > 0 ? (
            <span className="font-display text-4xl">{Math.round(progress * 100)}%</span>
          ) : (
            <Fingerprint size={60} strokeWidth={1.8} />
          )}
        </span>
      </button>
      <p className={cx('font-display text-lg text-center min-h-7', released ? 'text-rose-500 animate-shake' : 'text-slate-600')} aria-live="polite">
        {done ? '인증 완료!' : progress > 0 ? `손을 떼지 마세요! ${secLeft}초` : released ? '앗! 끝까지 꾹 눌러 주세요' : label}
      </p>
    </div>
  )
}
