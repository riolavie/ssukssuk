import { THEMES, stageIndex, CLASS_OBJECTS, classLevel } from '../lib/config'
import { cx } from './ui'

/** 개인 파트너 시각화 — 테마별 장면 + 5단계 진화 */
export function GrowthScene({ themeId, exp = 0, size = 'lg', className, burst }) {
  const t = THEMES[themeId] || THEMES.plant
  const idx = stageIndex(exp)
  const st = t.stages[idx]
  const big = size === 'lg'
  const emojiSize = big ? 'text-[7.5rem] sm:text-[9rem]' : size === 'md' ? 'text-7xl' : 'text-5xl'

  return (
    <div className={cx('relative overflow-hidden rounded-[2rem] bg-gradient-to-b', t.color, big ? 'h-72 sm:h-80' : size === 'md' ? 'h-44' : 'h-28', className)}>
      <SceneDeco themeId={t.id} big={big} />
      <div className="absolute inset-0 flex items-end justify-center pb-8">
        <div key={idx} className="animate-pop">
          <div
            className={cx(
              emojiSize, 'leading-none drop-shadow-[0_10px_8px_rgba(0,0,0,0.15)]',
              t.id === 'plant' && 'animate-sway origin-bottom',
              t.id === 'egg' && idx < 2 && 'animate-sway origin-bottom',
              (t.id === 'egg' && idx >= 2) && 'animate-float',
              t.id === 'space' && idx >= 3 && 'animate-float',
              idx === 4 && 'animate-glow',
            )}
            style={t.id === 'space' && idx === 3 ? { transform: 'rotate(-10deg)' } : st.upright ? { transform: 'rotate(-45deg)' } : undefined}
          >
            <span className="relative inline-block">
              {st.emoji}
              {st.cracked && <Crack />}
            </span>
          </div>
        </div>
      </div>
      {burst > 0 && <Burst emoji={t.actionEmoji} />}
    </div>
  )
}

function Crack() {
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
      <polyline points="22,46 34,38 42,50 52,36 60,50 70,40 80,48" fill="none" stroke="#78350f" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

function SceneDeco({ themeId, big }) {
  const s = big ? '' : 'scale-75 origin-top-left'
  if (themeId === 'plant')
    return (
      <>
        <div className="absolute -top-4 right-6 text-5xl opacity-90">☀️</div>
        <div className={cx('absolute top-6 left-6 text-3xl opacity-70', s)}>☁️</div>
        <div className="absolute bottom-0 inset-x-0 h-10 bg-amber-800/25 rounded-t-[50%]" />
      </>
    )
  if (themeId === 'egg')
    return (
      <>
        <div className="absolute top-5 left-6 text-2xl opacity-70">✨</div>
        <div className="absolute top-10 right-8 text-xl opacity-60">💛</div>
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-48 h-10 rounded-[50%] bg-amber-700/20" />
      </>
    )
  if (themeId === 'space')
    return (
      <>
        {[['10%', '15%'], ['80%', '12%'], ['60%', '30%'], ['25%', '45%'], ['88%', '55%']].map(([l, t], i) => (
          <span key={i} className="absolute text-sm opacity-70 animate-pulse" style={{ left: l, top: t, animationDelay: `${i * 0.3}s` }}>⭐</span>
        ))}
        <div className="absolute bottom-0 inset-x-0 h-8 bg-violet-900/15 rounded-t-[50%]" />
      </>
    )
  return (
    <>
      <div className="absolute top-5 right-6 text-3xl opacity-70">☁️</div>
      <div className="absolute bottom-0 inset-x-0 h-9 bg-emerald-700/20" />
    </>
  )
}

function Burst({ emoji }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {Array.from({ length: 12 }).map((_, i) => (
        <span key={i} className="absolute bottom-10 text-3xl animate-rise" style={{ left: `${15 + ((i * 53) % 70)}%`, animationDelay: `${(i % 6) * 0.12}s` }}>
          {i % 3 === 0 ? '✨' : emoji}
        </span>
      ))}
    </div>
  )
}

/** 5단계 진행 점 */
export function StageDots({ themeId, exp }) {
  const t = THEMES[themeId] || THEMES.plant
  const idx = stageIndex(exp)
  return (
    <ol className="flex items-center justify-between gap-1">
      {t.stages.map((s, i) => (
        <li key={i} className="flex flex-1 flex-col items-center gap-1">
          <span className={cx('grid h-11 w-11 place-items-center rounded-full text-2xl transition', i <= idx ? 'bg-white shadow ring-2' : 'bg-slate-100 grayscale opacity-50')} style={i <= idx ? { '--tw-ring-color': t.ring } : undefined}>
            {s.emoji}
          </span>
          <span className={cx('text-[11px] font-bold text-center leading-tight', i === idx ? t.accent : 'text-slate-400')}>{s.name}</span>
        </li>
      ))}
    </ol>
  )
}

/** 학급 공동 오브젝트 (TV 메인) */
export function ClassObject({ theme = 'tree', totalExp = 0, pulse, combo }) {
  const obj = CLASS_OBJECTS[theme] || CLASS_OBJECTS.tree
  const { stage } = classLevel(totalExp)
  const st = obj.stages[stage]
  return (
    <div className="relative grid place-items-center">
      <div className={cx('absolute h-[70%] w-[70%] rounded-full blur-3xl transition-all duration-700', combo ? 'bg-amber-300/70' : 'bg-white/60', pulse && 'scale-125')} />
      {st.deco && (
        <>
          <span className="absolute left-[8%] top-[18%] text-6xl animate-float">{st.deco}</span>
          <span className="absolute right-[8%] top-[30%] text-5xl animate-float" style={{ animationDelay: '1s' }}>{st.deco}</span>
        </>
      )}
      <div key={stage} className={cx('relative animate-pop leading-none drop-shadow-[0_20px_20px_rgba(0,0,0,.18)] transition-transform duration-500', pulse && 'scale-110', combo && 'animate-glow')} style={{ fontSize: 'min(34vh, 22vw)' }}>
        <span className={theme === 'tree' ? 'inline-block animate-sway origin-bottom' : 'inline-block animate-float'}>{st.emoji}</span>
      </div>
      {combo && <GoldenFruits />}
    </div>
  )
}

/** 80% 콤보 보너스 — 황금 열매 */
export function GoldenFruits() {
  return (
    <>
      {[['14%', '58%', 0], ['78%', '50%', .4], ['30%', '20%', .8], ['66%', '16%', 1.2]].map(([l, t, d], i) => (
        <span key={i} className="absolute text-6xl animate-float" style={{ left: l, top: t, animationDelay: `${d}s` }}>
          <span className="inline-block animate-glow" style={{ filter: 'sepia(1) saturate(5) hue-rotate(5deg) brightness(1.15)' }}>🍎</span>
        </span>
      ))}
    </>
  )
}
