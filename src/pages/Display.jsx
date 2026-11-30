import { useEffect, useMemo, useRef, useState } from 'react'
import { Maximize, Minimize, Tv, Zap } from 'lucide-react'
import { db, subClass, subStudents, subLogsSince, subDay, normalizeCode, getClass } from '../lib/api'
import { useSub, useNow, navigate } from '../lib/hooks'
import { ymd, hm } from '../lib/date'
import { CLASS_OBJECTS, classLevel, CLASS_LEVEL_EXP, COMBO_RATE, COMBO_BONUS, THEMES, stageIndex } from '../lib/config'
import { Button, Card, Spinner, Empty, Confetti, cx } from '../components/ui'
import { ClassObject, GoldenFruits } from '../components/Growth'
import { QR, joinUrl } from '../components/QR'

export function DisplayEntry() {
  const [code, setCode] = useState(() => { try { return JSON.parse(localStorage.getItem('ssuk:tvCode')) || '' } catch { return '' } })
  const [err, setErr] = useState('')
  const go = async (e) => {
    e.preventDefault()
    const c = normalizeCode(code)
    try {
      await db.signInAnon()
      if (!(await getClass(c))) return setErr('학급 코드를 찾을 수 없어요')
      localStorage.setItem('ssuk:tvCode', JSON.stringify(c))
      navigate(`/tv/${c}`)
    } catch { setErr('연결에 실패했어요') }
  }
  return (
    <div className="min-h-full grid place-items-center bg-gradient-to-br from-violet-100 to-sky-100 p-6">
      <Card className="w-full max-w-md p-8 text-center">
        <Tv className="mx-auto text-violet-500" size={56} />
        <h1 className="mt-3 font-display text-3xl">교실 TV 화면</h1>
        <p className="text-slate-500 mt-1">학급 코드를 입력하면 실시간 대시보드가 열려요</p>
        <form onSubmit={go} className="mt-6 space-y-3">
          <input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr('') }} placeholder="학급 코드" className="w-full h-16 rounded-2xl border-4 border-violet-200 text-center font-display text-3xl tracking-widest outline-none focus:border-violet-400" />
          {err && <p className="font-bold text-rose-500">{err}</p>}
          <Button variant="violet" size="lg" className="w-full">TV 화면 열기</Button>
        </form>
      </Card>
    </div>
  )
}

export default function Display({ classId }) {
  const [ready, setReady] = useState(false)
  useEffect(() => { db.signInAnon().then(() => setReady(true)).catch(() => setReady(true)) }, [])
  if (!ready) return <Spinner />
  return <DisplayInner classId={classId} />
}

function DisplayInner({ classId }) {
  const now = useNow(1000)
  const today = ymd(new Date(now))
  const [cls, clsErr] = useSub((cb, e) => subClass(classId, cb, e), [classId])
  const [students] = useSub((cb, e) => subStudents(classId, cb, e), [classId])
  const [logs] = useSub((cb, e) => subLogsSince(classId, today, cb, e), [classId, today])
  const [day] = useSub((cb, e) => subDay(classId, today, cb, e), [classId, today])

  const [toasts, setToasts] = useState([])
  const [pulse, setPulse] = useState(0)
  const [comboShow, setComboShow] = useState(false)
  const [full, setFull] = useState(false)
  const [bigQr, setBigQr] = useState(false)
  const seen = useRef(null)
  const prevCombo = useRef(null)

  // 새 승인 기록 감지 → 토스트 + 빛줄기
  useEffect(() => {
    if (!logs) return
    const approved = logs.filter((l) => l.status === 'APPROVED')
    if (seen.current === null) { seen.current = new Set(approved.map((l) => l.id)); return }
    const fresh = approved.filter((l) => !seen.current.has(l.id)).reverse()
    fresh.forEach((l) => seen.current.add(l.id))
    if (!fresh.length) return
    // 한꺼번에 많이 들어오면(80명 동시 실습) 하나로 묶어서 보여 줌
    const items = fresh.length > 3
      ? [{ group: fresh.length, exp: fresh.reduce((a, l) => a + (l.exp || 0), 0), names: fresh.slice(0, 3).map((l) => l.studentName) }]
      : fresh
    items.forEach((l, i) => {
      setTimeout(() => {
        const id = Math.random()
        setToasts((t) => [...t.slice(-2), { id, l }])
        setPulse((p) => p + 1)
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000)
      }, i * 700)
    })
  }, [logs])

  const combo = !!day?.comboTriggered
  useEffect(() => {
    if (!day) return
    if (prevCombo.current === false && combo) {
      setComboShow(true)
      const t = setTimeout(() => setComboShow(false), 9000)
      prevCombo.current = combo
      return () => clearTimeout(t)
    }
    prevCombo.current = combo
  }, [combo, day])

  // 화면 꺼짐 방지
  useEffect(() => {
    let lock
    const req = async () => { try { lock = await navigator.wakeLock?.request('screen') } catch { /* 미지원 */ } }
    req()
    const onVis = () => document.visibilityState === 'visible' && req()
    document.addEventListener('visibilitychange', onVis)
    const onFs = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFs)
    return () => { lock?.release?.(); document.removeEventListener('visibilitychange', onVis); document.removeEventListener('fullscreenchange', onFs) }
  }, [])

  const participants = useMemo(() => new Set(day?.participants || []), [day])
  const feed = useMemo(() => (logs || []).filter((l) => l.status === 'APPROVED' && (l.comment || l.emoji)).slice(0, 30), [logs])

  if (clsErr) return <Empty emoji="📡" title="연결할 수 없어요" desc="인터넷 연결이나 Firebase 설정을 확인해 주세요" />
  if (cls === null) return <Empty emoji="🔍" title={`'${classId}' 학급을 찾을 수 없어요`}><Button onClick={() => navigate('/tv')}>다시 입력</Button></Empty>
  if (!cls || !students) return <Spinner />

  const obj = CLASS_OBJECTS[cls.theme] || CLASS_OBJECTS.tree
  const lv = classLevel(cls.totalExp)
  const total = students.length || cls.studentCount || 1
  const rate = Math.min(1, participants.size / total)
  const toFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())

  return (
    <div className={cx('relative h-screen w-full overflow-hidden bg-gradient-to-br', obj.bg)}>
      {/* 상단 */}
      <header className="relative z-10 flex items-center gap-6 px-[2.5vw] pt-[2vh]">
        <button onClick={() => setBigQr(true)} title="크게 보기" className="shrink-0 rounded-[1vh] bg-white p-[0.5vh] shadow">
          <QR text={joinUrl(cls.code)} size={64} className="h-[7vh] w-[7vh]" />
        </button>
        <div className="min-w-0">
          <p className="font-display text-[3.2vh] text-slate-800 leading-tight truncate">{cls.name}</p>
          <p className="text-[1.8vh] font-bold text-slate-500">접속 코드 <span className="rounded-lg bg-white/80 px-2 py-0.5 font-display tracking-widest text-slate-800">{cls.code}</span></p>
        </div>
        <ComboBar rate={rate} count={participants.size} total={total} combo={combo} />
        <div className="text-right shrink-0">
          <p className="font-display text-[4.5vh] leading-none text-slate-700 tabular-nums">{hm(now)}</p>
          <button onClick={toFull} className="mt-1 inline-flex items-center gap-1 text-[1.5vh] font-bold text-slate-500 hover:text-slate-800">
            {full ? <Minimize size={14} /> : <Maximize size={14} />} {full ? '창 모드' : '전체 화면'}
          </button>
        </div>
      </header>

      <div className="relative z-10 grid h-[calc(100vh-11vh)] grid-cols-[1fr_28vw] gap-[2vw] px-[2.5vw] pb-[2.5vh] pt-[2vh]">
        {/* 중앙: 공동 오브젝트 */}
        <section className="relative flex flex-col rounded-[3vh] bg-white/40 backdrop-blur-sm ring-1 ring-white/60 overflow-hidden">
          <div className="flex items-center justify-between px-[2vw] pt-[2vh]">
            <div>
              <p className="text-[1.8vh] font-bold text-slate-500">우리 반 {obj.name}</p>
              <p className="font-display text-[4.2vh] text-slate-800 leading-tight">Lv.{lv.level} <span className="text-[3vh]">{obj.stages[lv.stage].name}</span></p>
            </div>
            <div className="text-right">
              <p className="text-[1.8vh] font-bold text-slate-500">누적 에너지</p>
              <p className="font-display text-[4.2vh] text-slate-800 tabular-nums leading-tight">{cls.totalExp.toLocaleString()}</p>
            </div>
          </div>
          <div className="relative flex-1 min-h-0">
            <Beams pulse={pulse} />
            <div className="absolute inset-0 grid place-items-center">
              <ClassObject theme={cls.theme} totalExp={cls.totalExp} pulse={toasts.length > 0} combo={combo} />
            </div>
            {combo && !comboShow && <GoldenFruits />}
          </div>
          <div className="px-[2vw]">
            <div className="flex justify-between text-[1.7vh] font-bold text-slate-600 mb-1">
              <span>다음 레벨까지</span><span className="tabular-nums">{lv.inLevel} / {CLASS_LEVEL_EXP}</span>
            </div>
            <div className="h-[2.6vh] rounded-full bg-white/70 overflow-hidden ring-1 ring-white">
              <div className={cx('h-full rounded-full bg-gradient-to-r transition-all duration-1000 ease-out relative', obj.bar)} style={{ width: `${lv.pct}%` }}>
                <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent_30%,rgba(255,255,255,.5)_50%,transparent_70%)] animate-pulse" />
              </div>
            </div>
          </div>
          {/* 학생 숲 */}
          <div className="mt-[1.5vh] mb-[1.5vh] px-[2vw]">
            <div className="flex flex-wrap justify-center gap-[0.5vw]">
              {students.map((s) => {
                const on = participants.has(s.id)
                const t = THEMES[s.currentTheme]
                return (
                  <div key={s.id} className={cx('flex flex-col items-center rounded-[1.2vh] px-[0.4vw] py-[0.4vh] transition-all duration-500', on ? 'bg-white/90 shadow' : 'opacity-40')} title={s.name}>
                    <span className="text-[3vh] leading-none">{t ? t.stages[stageIndex(s.currentExp)].emoji : '🌟'}</span>
                    <span className="text-[1.25vh] font-bold text-slate-600 mt-0.5">{s.name}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* 우측: 라이브 피드 */}
        <aside className="flex min-h-0 flex-col rounded-[3vh] bg-white/70 backdrop-blur ring-1 ring-white/70">
          <p className="flex items-center gap-2 px-[1.4vw] pt-[2vh] pb-[1vh] font-display text-[2.6vh] text-slate-700">
            <span className="relative flex h-[1.4vh] w-[1.4vh]"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" /><span className="relative inline-flex h-full w-full rounded-full bg-rose-500" /></span>
            오늘의 한마디
          </p>
          <ul className="flex-1 min-h-0 overflow-hidden px-[1vw] pb-[1.5vh] space-y-[1.2vh] [mask-image:linear-gradient(to_bottom,black_80%,transparent)]">
            {feed.length === 0 && <li className="text-center text-slate-400 text-[2vh] pt-[6vh]">첫 번째 미션을 기다리고 있어요 🌱</li>}
            {feed.map((l) => (
              <li key={l.id} className="animate-slide-in flex gap-[0.8vw] items-start">
                <span className="grid h-[5.5vh] w-[5.5vh] shrink-0 place-items-center rounded-full bg-white text-[3.2vh] shadow-sm">{l.emoji || '⭐'}</span>
                <div className="min-w-0 flex-1 rounded-[1.8vh] rounded-tl-sm bg-white px-[1vw] py-[1vh] shadow-sm">
                  <p className="text-[1.5vh] font-bold text-slate-400">{l.studentName} · {l.missionIcon} {l.missionTitle}</p>
                  <p className="text-[2.2vh] font-bold text-slate-700 leading-snug break-keep">{l.comment || '미션 완료!'}</p>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {/* 하단 토스트 */}
      <div className="pointer-events-none absolute bottom-[24vh] left-[2.5vw] right-[32vw] z-20 flex flex-col items-center gap-[1vh]">
        {toasts.map(({ id, l }) => (
          <div key={id} className="animate-slide-up flex items-center gap-[1vw] rounded-full bg-slate-900/85 px-[2vw] py-[1.2vh] text-white shadow-2xl">
            <Zap className="text-amber-300" size={28} />
            {l.group ? (
              <span className="text-[2.4vh] font-bold">
                <span className="text-amber-300">{l.names.join(', ')}</span>님 외 <span className="text-lime-300">{l.group - l.names.length}명</span>이 에너지를 보냈습니다! <span className="text-amber-300">+{l.exp}</span>
              </span>
            ) : (
              <span className="text-[2.4vh] font-bold">
                <span className="text-amber-300">{l.studentName}</span>님이 <span className="text-lime-300">{l.missionIcon} {l.missionTitle}</span> 에너지를 보냈습니다! <span className="text-amber-300">+{l.exp}</span>
              </span>
            )}
          </div>
        ))}
      </div>

      {comboShow && <ComboCelebration />}
      {bigQr && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/60 backdrop-blur" onClick={() => setBigQr(false)}>
          <div className="rounded-[4vh] bg-white p-[4vh] text-center shadow-2xl">
            <p className="font-display text-[4.5vh] text-slate-800">📱 카메라로 찍고 들어오세요!</p>
            <QR text={joinUrl(cls.code)} size={420} className="mx-auto my-[2vh] h-[55vh] w-[55vh]" />
            <p className="text-[2.4vh] text-slate-500">또는 주소 입력 후 학급 코드 <b className="font-display tracking-widest text-emerald-700 text-[3.5vh]">{cls.code}</b></p>
            <p className="mt-[1vh] text-[1.8vh] text-slate-400">{joinUrl(cls.code).replace(/^https?:\/\//, '').replace(/#\/join\/.*$/, '')} · 화면을 누르면 닫혀요</p>
          </div>
        </div>
      )}
    </div>
  )
}

function ComboBar({ rate, count, total, combo }) {
  const pct = Math.round(rate * 100)
  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-end justify-between mb-[0.6vh]">
        <span className="font-display text-[2.2vh] text-slate-700">{combo ? '🌈 오늘의 콤보 달성!' : '오늘의 참여율'}</span>
        <span className="font-display text-[2.2vh] text-slate-700 tabular-nums">{count} / {total}명 · <b className={combo ? 'text-amber-600' : ''}>{pct}%</b></span>
      </div>
      <div className="relative h-[3.2vh] rounded-full bg-white/80 ring-2 ring-white">
        <div
          className={cx('h-full rounded-full transition-all duration-1000', combo ? 'bg-[linear-gradient(90deg,#f87171,#fb923c,#facc15,#4ade80,#60a5fa,#a78bfa)]' : 'bg-gradient-to-r from-sky-400 to-violet-500')}
          style={{ width: `${pct}%` }}
        />
        <div className="absolute -top-[0.8vh] -bottom-[0.8vh] w-[0.3vw] min-w-1 rounded-full bg-amber-500" style={{ left: `${COMBO_RATE * 100}%` }} />
        <span className="absolute -bottom-[2.4vh] -translate-x-1/2 text-[1.4vh] font-bold text-amber-700" style={{ left: `${COMBO_RATE * 100}%` }}>80% 황금 열매</span>
      </div>
    </div>
  )
}

function Beams({ pulse }) {
  if (!pulse) return null
  return (
    <div key={pulse} className="pointer-events-none absolute inset-0" aria-hidden>
      {[20, 38, 50, 62, 80].map((l, i) => (
        <span
          key={i}
          className="absolute bottom-0 w-[0.6vw] h-full origin-bottom animate-beam rounded-full bg-gradient-to-t from-amber-200/0 via-amber-200/90 to-white/0"
          style={{ left: `${l}%`, animationDelay: `${i * 0.08}s` }}
        />
      ))}
    </div>
  )
}

function ComboCelebration() {
  return (
    <div className="pointer-events-none fixed inset-0 z-40 grid place-items-center bg-white/20">
      <Confetti count={80} emojis={['🍎', '✨', '🌟', '🎉', '🌈']} />
      <svg viewBox="0 0 200 110" className="absolute w-[90vw] max-w-[1400px] animate-rainbow" aria-hidden>
        {['#f87171', '#fb923c', '#facc15', '#4ade80', '#60a5fa', '#818cf8', '#c084fc'].map((c, i) => (
          <path key={c} d={`M ${10 + i * 6} 105 A ${90 - i * 6} ${90 - i * 6} 0 0 1 ${190 - i * 6} 105`} fill="none" stroke={c} strokeWidth="6" strokeLinecap="round" opacity=".9" />
        ))}
      </svg>
      <div className="relative animate-pop rounded-[4vh] bg-white/95 px-[5vw] py-[4vh] text-center shadow-2xl ring-8 ring-amber-300">
        <p className="text-[9vh] leading-none animate-glow"><span style={{ filter: 'sepia(1) saturate(5) hue-rotate(5deg) brightness(1.15)' }}>🍎</span></p>
        <p className="mt-[1vh] font-display text-[6vh] text-amber-600">80% 콤보 달성!</p>
        <p className="font-display text-[3vh] text-slate-700">우리 반 모두가 함께 해냈어요! 황금 열매 보너스 +{COMBO_BONUS}</p>
      </div>
    </div>
  )
}
