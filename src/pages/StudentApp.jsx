import { useEffect, useMemo, useState } from 'react'
import { LogOut, Sprout, BookOpen, ShieldCheck, Hourglass, CheckCircle2, RotateCcw, Sparkles, Users } from 'lucide-react'
import { db, subClass, subStudent, subMissions, subLogsSince, subPendingLogs, submitMission, chooseTheme, ackCelebrate } from '../lib/api'
import { useSub, useLocal, useNow, navigate } from '../lib/hooks'
import { ymd, weekStart, timeAgo } from '../lib/date'
import { THEMES, THEME_LIST, MOOD_EMOJIS, COMMENT_MAX, stageIndex, classLevel, CLASS_OBJECTS, COMBO_RATE } from '../lib/config'
import { Button, Card, Badge, Modal, Spinner, Empty, ProgressBar, Confetti, cx, useToast } from '../components/ui'
import { GrowthScene, StageDots } from '../components/Growth'
import { LongPressButton } from '../components/LongPressButton'
import { ReviewList } from '../components/ReviewList'
import StudentLogin from './StudentLogin'

export default function StudentApp() {
  const [classCode, setClassCode] = useLocal('ssuk:classCode', null)
  const [session, setSession] = useLocal('ssuk:student', null)
  const [authed, setAuthed] = useState(false)
  const [authErr, setAuthErr] = useState(null)

  useEffect(() => {
    db.signInAnon().then(() => setAuthed(true)).catch((e) => { console.error(e); setAuthErr(e) })
  }, [])

  if (authErr) return <Empty emoji="📡" title="서버에 연결할 수 없어요" desc="인터넷 연결을 확인하거나 선생님께 알려 주세요" />
  if (!authed) return <Spinner label="연결하는 중…" />

  if (!session || session.classId !== classCode) {
    return (
      <StudentLogin
        classCode={classCode}
        setClassCode={setClassCode}
        onLogin={(s) => setSession({ classId: classCode, studentId: s.id })}
      />
    )
  }
  return <StudentHome classId={session.classId} studentId={session.studentId} onLogout={() => setSession(null)} />
}

function StudentHome({ classId, studentId, onLogout }) {
  const now = useNow(60000)
  const today = ymd(new Date(now))
  const week = weekStart(new Date(now))
  const [cls] = useSub((cb, e) => subClass(classId, cb, e), [classId])
  const [me] = useSub((cb, e) => subStudent(classId, studentId, cb, e), [classId, studentId])
  const [missions] = useSub((cb, e) => subMissions(classId, cb, e), [classId])
  const [logs] = useSub((cb, e) => subLogsSince(classId, week, cb, e), [classId, week])
  const isApprover = (me?.authorities?.length || 0) > 0
  const [pending] = useSub(isApprover ? (cb, e) => subPendingLogs(classId, cb, e) : null, [classId, isApprover])
  const [tab, setTab] = useState('grow')
  const [openMission, setOpenMission] = useState(null)
  const [burst, setBurst] = useState(0)
  const [confirmLogout, setConfirmLogout] = useState(false)

  // 학생이 삭제된 경우
  useEffect(() => { if (me === null) onLogout() }, [me, onLogout])

  const myLogs = useMemo(() => (logs || []).filter((l) => l.studentId === studentId), [logs, studentId])
  const myPendingCount = myLogs.filter((l) => l.status === 'PENDING').length
  const toReview = useMemo(
    () => (pending || []).filter((l) => me?.authorities?.includes(l.approverTag)),
    [pending, me?.authorities],
  )

  if (!me || !cls || !missions) return <Spinner />

  // 파트너가 없으면 고르기 (축하 모달이 먼저)
  if (me.celebrate) return <CelebrateScreen me={me} onNext={() => ackCelebrate(classId, studentId)} />
  if (!me.currentTheme) return <ThemePicker me={me} onPick={(id) => chooseTheme(classId, studentId, id)} />

  const theme = THEMES[me.currentTheme]
  const tabs = [
    { id: 'grow', label: '나의 성장', icon: Sprout },
    { id: 'book', label: '나의 도감', icon: BookOpen, count: me.collection?.length || 0, countCls: 'bg-slate-200 text-slate-600' },
    ...(isApprover ? [{ id: 'review', label: '승인 관리', icon: ShieldCheck, count: toReview.length, countCls: 'bg-rose-500 text-white' }] : []),
  ]

  return (
    <div className="min-h-full bg-gradient-to-b from-lime-50 to-emerald-50 pb-24 sm:pb-10">
      {/* 상단 바 */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur border-b border-slate-100">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 h-16">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-lime-200 to-emerald-300 text-2xl">{theme.stages[stageIndex(me.currentExp)].emoji}</span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-emerald-600 truncate">{cls.name}</p>
            <p className="font-display text-xl leading-tight truncate">{me.number}번 {me.name}</p>
          </div>
          <nav className="hidden sm:flex gap-1">
            {tabs.map((t) => <TabBtn key={t.id} t={t} active={tab === t.id} onClick={() => setTab(t.id)} />)}
          </nav>
          <Button variant="ghost" size="sm" onClick={() => setConfirmLogout(true)} aria-label="나가기"><LogOut size={18} /><span className="hidden md:inline">나가기</span></Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-5">
        {tab === 'grow' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <div className="space-y-5">
              <Card className="p-4">
                <div className="relative">
                  <GrowthScene themeId={me.currentTheme} exp={me.currentExp} burst={burst} key={burst} />
                  {myPendingCount > 0 && (
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1.5 font-bold text-sky-700 shadow animate-pop">
                      <Hourglass size={16} className="animate-pulse" /> 승인 대기 {myPendingCount}
                    </span>
                  )}
                  <span className={cx('absolute right-3 top-3 rounded-full bg-white/90 px-3 py-1.5 text-sm font-bold shadow', theme.accent)}>{theme.name}</span>
                </div>
                <div className="px-1 pt-4">
                  <div className="flex items-baseline justify-between">
                    <p className="font-display text-2xl">{theme.stages[stageIndex(me.currentExp)].name}</p>
                    <p className="font-display text-lg text-slate-500"><span className={theme.accent}>{me.currentExp}</span> / 100</p>
                  </div>
                  <ProgressBar value={me.currentExp} className="mt-2" height="h-5" barClass="from-lime-400 via-emerald-400 to-teal-400" />
                  <p className="mt-2 text-sm text-slate-500">
                    {100 - me.currentExp <= 0 ? '곧 완성돼요!' : <>완성까지 <b>{100 - me.currentExp}</b> 남았어요 · 미션으로 {theme.actionWord}!</>}
                  </p>
                  <div className="mt-4"><StageDots themeId={me.currentTheme} exp={me.currentExp} /></div>
                </div>
              </Card>
              <ClassMini cls={cls} today={today} />
            </div>
            <div className="space-y-5">
              <MissionList missions={missions} myLogs={myLogs} today={today} week={week} onOpen={setOpenMission} />
              <FriendFeed logs={(logs || []).filter((l) => l.date === today && l.status === 'APPROVED' && l.comment)} />
            </div>
          </div>
        )}
        {tab === 'book' && <CollectionView me={me} />}
        {tab === 'review' && isApprover && (
          <div className="mx-auto max-w-3xl">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <h2 className="font-display text-3xl">승인 관리</h2>
              {me.authorities.map((a) => <Badge key={a} className="bg-sky-100 text-sky-700 text-sm">{a}</Badge>)}
            </div>
            <p className="mb-4 text-slate-500">친구가 미션을 정말 했는지 확인하고 승인해 주세요. 승인하면 친구의 파트너와 우리 반 숲이 함께 자라요!</p>
            <ReviewList classId={classId} logs={pending ? toReview : null} reviewer={`${me.name}(${me.authorities.join('·')})`} selfId={me.id} />
            {!pending && <Spinner />}
          </div>
        )}
      </main>

      {/* 모바일 하단 탭 */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-100 grid pb-[env(safe-area-inset-bottom)]" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={cx('relative flex flex-col items-center gap-0.5 py-2.5 font-bold text-xs', tab === t.id ? 'text-emerald-600' : 'text-slate-400')}>
            <t.icon size={24} />
            {t.label}
            {t.id === 'review' && t.count > 0 && <span className="absolute top-1 right-[28%] min-w-5 rounded-full bg-rose-500 px-1 text-[11px] text-white">{t.count}</span>}
          </button>
        ))}
      </nav>

      <MissionModal
        mission={openMission}
        me={me}
        classId={classId}
        onClose={() => setOpenMission(null)}
        onGrow={() => setBurst((b) => b + 1)}
      />

      <Modal open={confirmLogout} onClose={() => setConfirmLogout(false)} title="나갈까요?" size="sm">
        <p className="text-slate-600">다른 친구가 이 기기를 쓸 수 있도록 로그아웃해요.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setConfirmLogout(false)}>더 있을래요</Button>
          <Button variant="danger" onClick={onLogout}>나가기</Button>
        </div>
        <button className="mt-4 w-full text-sm text-slate-400 underline" onClick={() => { onLogout(); navigate('/') }}>처음 화면으로</button>
      </Modal>
    </div>
  )
}

function TabBtn({ t, active, onClick }) {
  return (
    <button onClick={onClick} className={cx('inline-flex items-center gap-1.5 rounded-xl px-3 h-10 font-bold transition', active ? 'bg-emerald-100 text-emerald-700' : 'text-slate-500 hover:bg-slate-100')}>
      <t.icon size={18} /> {t.label}
      {t.count > 0 && <span className={cx('rounded-full px-1.5 text-xs', t.countCls)}>{t.count}</span>}
    </button>
  )
}

/** 학급 공동 목표 미니 카드 */
function ClassMini({ cls, today }) {
  const obj = CLASS_OBJECTS[cls.theme] || CLASS_OBJECTS.tree
  const lv = classLevel(cls.totalExp)
  const rate = cls.today?.date === today ? cls.dailyRate || 0 : 0
  const combo = cls.comboDate === today && cls.comboTriggered
  return (
    <Card className={cx('p-5 bg-gradient-to-br', obj.bg)}>
      <div className="flex items-center gap-4">
        <span className="text-6xl animate-float">{obj.stages[lv.stage].emoji}</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-slate-500 flex items-center gap-1"><Users size={14} /> 우리 반 {obj.name}</p>
          <p className="font-display text-xl">Lv.{lv.level} {obj.stages[lv.stage].name}</p>
          <ProgressBar value={lv.pct} className="mt-1.5 bg-white/70" height="h-3" barClass={obj.bar} />
        </div>
      </div>
      <div className="mt-4 rounded-2xl bg-white/70 p-3">
        <div className="flex justify-between text-sm font-bold">
          <span>오늘 우리 반 참여율</span>
          <span className={combo ? 'text-amber-600' : 'text-slate-600'}>{Math.round(rate * 100)}%</span>
        </div>
        <div className="relative mt-1.5">
          <ProgressBar value={rate * 100} height="h-3" barClass={combo ? 'from-amber-300 via-yellow-400 to-orange-400' : 'from-sky-400 to-violet-400'} />
          <span className="absolute -top-1 h-5 w-0.5 bg-amber-500" style={{ left: `${COMBO_RATE * 100}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          {combo ? '🎉 오늘 80% 콤보 달성! 황금 열매 보너스를 받았어요!' : `${COMBO_RATE * 100}%가 넘으면 황금 열매 보너스가 터져요 ✨`}
        </p>
      </div>
    </Card>
  )
}

function missionState(m, myLogs, today, week) {
  const scope = myLogs.filter((l) => l.missionId === m.id && (m.period === 'WEEKLY' ? l.week === week : l.date === today))
  if (scope.some((l) => l.status === 'APPROVED')) return 'done'
  if (scope.some((l) => l.status === 'PENDING')) return 'pending'
  if (scope.some((l) => l.status === 'REJECTED')) return 'rejected'
  return 'todo'
}

function MissionList({ missions, myLogs, today, week, onOpen }) {
  const active = missions.filter((m) => m.active !== false)
  const withState = active.map((m) => ({ m, st: missionState(m, myLogs, today, week) }))
  const order = { rejected: 0, todo: 1, pending: 2, done: 3 }
  withState.sort((a, b) => order[a.st] - order[b.st])
  const doneCount = withState.filter((x) => x.st === 'done').length

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-2xl">오늘의 미션</h2>
        <Badge className="bg-emerald-100 text-emerald-700 text-sm">{doneCount} / {withState.length} 완료</Badge>
      </div>
      {withState.length === 0 ? (
        <Empty emoji="📋" title="아직 미션이 없어요" desc="선생님이 미션을 열어 주실 거예요" />
      ) : (
        <ul className="space-y-3">
          {withState.map(({ m, st }) => (
            <li key={m.id}>
              <button
                disabled={st === 'done' || st === 'pending'}
                onClick={() => onOpen(m)}
                className={cx(
                  'w-full flex items-center gap-3 rounded-2xl p-3 text-left transition ring-2',
                  st === 'todo' && 'bg-white ring-slate-100 hover:ring-emerald-300 hover:-translate-y-0.5 shadow-sm active:scale-[.98]',
                  st === 'rejected' && 'bg-rose-50 ring-rose-200 hover:ring-rose-300',
                  st === 'pending' && 'bg-sky-50 ring-sky-100',
                  st === 'done' && 'bg-slate-50 ring-transparent opacity-70',
                )}
              >
                <span className={cx('grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-3xl', st === 'done' ? 'bg-emerald-100' : 'bg-lime-50')}>{m.icon || '⭐'}</span>
                <span className="min-w-0 flex-1">
                  <span className={cx('block font-display text-lg leading-snug', st === 'done' && 'line-through decoration-2 text-slate-400')}>{m.title}</span>
                  <span className="block text-sm text-slate-500 truncate">{m.desc}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    <Badge className="bg-amber-100 text-amber-700">+{m.exp}</Badge>
                    {m.type === 'APPROVAL' ? <Badge className="bg-sky-100 text-sky-700">{m.approverTag || '선생님'} 확인</Badge> : <Badge className="bg-lime-100 text-lime-700">바로 성장</Badge>}
                    {m.period === 'WEEKLY' && <Badge className="bg-violet-100 text-violet-700">이번 주</Badge>}
                  </span>
                </span>
                <span className="shrink-0 text-center w-16">
                  {st === 'done' && <><CheckCircle2 className="mx-auto text-emerald-500" size={30} /><span className="text-xs font-bold text-emerald-600">완료</span></>}
                  {st === 'pending' && <><Hourglass className="mx-auto text-sky-500 animate-pulse" size={28} /><span className="text-xs font-bold text-sky-600">확인 중</span></>}
                  {st === 'rejected' && <><RotateCcw className="mx-auto text-rose-500" size={28} /><span className="text-xs font-bold text-rose-600">다시 하기</span></>}
                  {st === 'todo' && <span className="inline-block rounded-xl bg-emerald-500 px-3 py-2 font-display text-white shadow-[0_3px_0_#059669]">도전</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function FriendFeed({ logs }) {
  if (!logs.length) return null
  return (
    <Card className="p-5">
      <h2 className="font-display text-xl mb-3">💬 친구들의 한마디</h2>
      <ul className="flex gap-2 overflow-x-auto pb-1 scroll-thin">
        {logs.slice(0, 12).map((l) => (
          <li key={l.id} className="shrink-0 w-44 rounded-2xl bg-lime-50 p-3">
            <p className="text-2xl">{l.emoji}</p>
            <p className="font-bold text-slate-700 leading-snug">“{l.comment}”</p>
            <p className="mt-1 text-xs text-slate-400">{l.studentName} · {timeAgo(l.timestamp)}</p>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/** 미션 인증 모달 — 이모지 + 한 줄 소감 + 2.5초 꾹 누르기 */
function MissionModal({ mission, me, classId, onClose, onGrow }) {
  const toast = useToast()
  const [emoji, setEmoji] = useState('')
  const [comment, setComment] = useState('')
  const [result, setResult] = useState(null) // 'APPROVED' | 'PENDING'
  const [resetKey, setResetKey] = useState(0)

  useEffect(() => { setEmoji(''); setComment(''); setResult(null); setResetKey((k) => k + 1) }, [mission?.id])

  if (!mission) return null
  const theme = THEMES[me.currentTheme] || THEMES.plant
  const needComment = !!mission.requireComment
  const ready = emoji && (!needComment || comment.trim().length >= 2)
  const hint = !emoji ? '먼저 기분을 골라 주세요 👆' : needComment && comment.trim().length < 2 ? '한 줄 소감을 써 주세요 ✏️' : ''

  const complete = async () => {
    try {
      const r = await submitMission(classId, me, mission, { emoji, comment })
      setResult(r.status)
      if (r.status === 'APPROVED') {
        onGrow()
        setTimeout(onClose, 1900)
      }
    } catch (e) {
      toast(e.message || '저장하지 못했어요. 다시 해 보세요', 'error')
      setResetKey((k) => k + 1)
    }
  }

  return (
    <Modal open={!!mission} onClose={onClose} title={result ? '' : `${mission.icon || '⭐'} ${mission.title}`}>
      {result === 'APPROVED' && (
        <div className="py-6 text-center">
          <div className="relative mx-auto h-40 w-40">
            <span className="absolute inset-0 grid place-items-center text-8xl animate-pop">{theme.actionEmoji}</span>
            {Array.from({ length: 8 }).map((_, i) => (
              <span key={i} className="absolute bottom-6 text-2xl animate-rise" style={{ left: `${10 + i * 11}%`, animationDelay: `${i * 0.1}s` }}>✨</span>
            ))}
          </div>
          <p className="font-display text-3xl text-emerald-600">+{mission.exp} 쑥쑥!</p>
          <p className="mt-1 text-slate-500">내 파트너가 자라고, 우리 반 숲에도 에너지를 보냈어요!</p>
        </div>
      )}
      {result === 'PENDING' && (
        <div className="py-6 text-center">
          <div className="text-8xl animate-pop">⏳</div>
          <p className="mt-3 font-display text-2xl text-sky-600">확인을 기다리고 있어요</p>
          <p className="mt-1 text-slate-500"><b>{mission.approverTag || '선생님'}</b> 친구가 확인하면 쑥쑥 자라요!</p>
          <Button className="mt-6 w-full" onClick={onClose}>좋아요</Button>
        </div>
      )}
      {!result && (
        <div>
          {mission.desc && <p className="text-slate-600 -mt-1">{mission.desc}</p>}
          <div className="mt-5">
            <p className="font-bold text-slate-700 mb-2">1. 지금 기분은 어때요?</p>
            <div className="grid grid-cols-5 gap-2">
              {MOOD_EMOJIS.map((m) => (
                <button
                  key={m.emoji}
                  onClick={() => setEmoji(m.emoji)}
                  aria-pressed={emoji === m.emoji}
                  className={cx('flex flex-col items-center rounded-2xl py-2 ring-2 transition', emoji === m.emoji ? 'bg-amber-50 ring-amber-400 scale-105' : 'bg-slate-50 ring-transparent hover:ring-slate-200')}
                >
                  <span className={cx('text-4xl transition', emoji && emoji !== m.emoji && 'opacity-40')}>{m.emoji}</span>
                  <span className="text-[11px] font-bold text-slate-500 mt-0.5">{m.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="mt-5">
            <p className="font-bold text-slate-700 mb-2">2. 한 줄 소감 {needComment ? <span className="text-rose-500 text-sm">(꼭 써요)</span> : <span className="text-slate-400 text-sm">(안 써도 돼요)</span>}</p>
            <div className="relative">
              <input
                value={comment}
                maxLength={COMMENT_MAX}
                onChange={(e) => setComment(e.target.value.slice(0, COMMENT_MAX))}
                placeholder="예) 끝까지 해서 뿌듯했다"
                className="w-full h-14 rounded-2xl border-2 border-slate-200 px-4 pr-16 text-lg outline-none focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100"
              />
              <span className={cx('absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold', comment.length >= COMMENT_MAX ? 'text-rose-500' : 'text-slate-400')}>{comment.length}/{COMMENT_MAX}</span>
            </div>
          </div>
          <div className="mt-6 rounded-3xl bg-slate-50 py-5">
            <p className="text-center font-bold text-slate-700 mb-3">3. 버튼을 {2.5}초 동안 꾹 눌러요</p>
            <LongPressButton key={resetKey} disabled={!ready} onComplete={complete} color={theme.ring} />
            {hint && <p className="mt-1 text-center text-sm font-bold text-amber-600">{hint}</p>}
          </div>
        </div>
      )}
    </Modal>
  )
}

/** 파트너 고르기 */
function ThemePicker({ me, onPick }) {
  const [sel, setSel] = useState(null)
  const [busy, setBusy] = useState(false)
  const first = !(me.collection?.length)
  return (
    <div className="min-h-full dotted-bg">
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="text-center">
          <p className="text-5xl">{first ? '👋' : '🌈'}</p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl">{first ? `${me.name}, 반가워요!` : '새로운 파트너를 골라요!'}</h1>
          <p className="mt-2 text-slate-600">함께 자랄 파트너를 하나 골라 주세요. 100%가 되면 도감에 등록돼요!</p>
          {me.currentExp > 0 && <p className="mt-1 text-sm font-bold text-emerald-600">남은 에너지 {me.currentExp}점이 새 파트너에게 이어져요 ✨</p>}
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {THEME_LIST.map((t) => {
            const got = (me.collection || []).filter((n) => t.finals.some((f) => f.name === n)).length
            const on = sel === t.id
            return (
              <button
                key={t.id}
                onClick={() => setSel(t.id)}
                aria-pressed={on}
                className={cx('rounded-[2rem] p-5 text-left bg-white shadow-sm ring-4 transition', on ? 'ring-emerald-400 -translate-y-1 shadow-lg' : 'ring-transparent hover:ring-slate-200')}
              >
                <div className={cx('rounded-3xl bg-gradient-to-b p-4 flex items-end justify-between', t.color)}>
                  {t.stages.map((s, i) => (
                    <span key={i} className="text-center" style={{ fontSize: 22 + i * 7 }}>{s.emoji}</span>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <p className="font-display text-2xl">{t.name}</p>
                  {on && <CheckCircle2 className="text-emerald-500" size={30} />}
                </div>
                <p className="text-slate-500">{t.desc}</p>
                <p className="mt-2 text-sm font-bold text-slate-400">도감 {got} / {t.finals.length}</p>
              </button>
            )
          })}
        </div>
        <div className="sticky bottom-4 mt-8">
          <Button size="lg" className="w-full" disabled={!sel} loading={busy} onClick={async () => { setBusy(true); await onPick(sel) }}>
            <Sparkles /> {sel ? `${THEMES[sel].name}(으)로 시작할래요!` : '파트너를 골라 주세요'}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** 100% 달성 축하 화면 */
function CelebrateScreen({ me, onNext }) {
  const c = me.celebrate
  const t = THEMES[c.theme] || THEMES.plant
  const [busy, setBusy] = useState(false)
  return (
    <div className={cx('min-h-full grid place-items-center bg-gradient-to-b p-6', t.color)}>
      <Confetti count={70} />
      <div className="text-center">
        <p className="font-display text-2xl text-slate-700 animate-slide-up">축하해요! 🎉</p>
        <div className="my-6 relative">
          <div className="absolute inset-0 m-auto h-56 w-56 rounded-full bg-white/70 blur-2xl" />
          <div className="relative text-[10rem] leading-none animate-pop animate-glow">{c.emoji}</div>
        </div>
        <h1 className="font-display text-5xl text-slate-800">{c.name}</h1>
        <p className="mt-3 text-lg text-slate-700">{t.name}을(를) 끝까지 키웠어요!<br /><b>나의 도감</b>에 등록되었어요 📖</p>
        <p className="mt-2 text-sm text-slate-500">지금까지 모은 도감 {me.collection?.length || 0}개</p>
        <Button size="lg" className="mt-8 px-10" loading={busy} onClick={async () => { setBusy(true); await onNext() }}>
          새 파트너 고르기 →
        </Button>
      </div>
    </div>
  )
}

/** 나의 도감 */
function CollectionView({ me }) {
  const col = me.collection || []
  const total = THEME_LIST.reduce((a, t) => a + t.finals.length, 0)
  const unique = new Set(col).size
  return (
    <div>
      <div className="flex items-end justify-between flex-wrap gap-2">
        <div>
          <h2 className="font-display text-3xl">나의 도감</h2>
          <p className="text-slate-500">파트너를 100%까지 키우면 하나씩 모여요</p>
        </div>
        <div className="rounded-2xl bg-white px-4 py-2 shadow-sm font-display text-xl">📖 {unique} / {total}</div>
      </div>
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        {THEME_LIST.map((t) => (
          <Card key={t.id} className="p-5">
            <p className={cx('font-display text-xl', t.accent)}>{t.name}</p>
            <div className="mt-3 grid grid-cols-3 gap-3">
              {t.finals.map((f) => {
                const n = col.filter((x) => x === f.name).length
                return (
                  <div key={f.name} className={cx('relative rounded-2xl p-3 text-center', n ? `bg-gradient-to-b ${t.color}` : 'bg-slate-50')}>
                    <div className={cx('text-5xl', !n && 'brightness-0 opacity-15')}>{f.emoji}</div>
                    <p className={cx('mt-1 text-sm font-bold', n ? 'text-slate-700' : 'text-slate-300')}>{n ? f.name : '???'}</p>
                    {n > 1 && <span className="absolute right-1.5 top-1.5 rounded-full bg-white px-1.5 text-xs font-bold text-slate-600 shadow">×{n}</span>}
                  </div>
                )
              })}
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
