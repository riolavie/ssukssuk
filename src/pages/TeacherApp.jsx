import { useEffect, useMemo, useState } from 'react'
import {
  LayoutDashboard, ListChecks, Users, BarChart3, Settings, LogOut, Plus, Tv, Copy, Pencil, Trash2,
  KeyRound, Upload, Download, Home, ChevronDown, Check, RefreshCw, ShieldCheck, MailCheck, Hourglass, Ban,
} from 'lucide-react'
import {
  db, isDemoMode, DEMO, createClass, listMyClasses, subClass, subStudents, subMissions, subLogsOn, subPendingLogs,
  addMission, updateMission, deleteMission, addStudent, bulkAddStudents, parseRoster, updateStudent, resetPin,
  deleteStudent, updateClass, resetClassProgress, listLogsBetween, subDay,
  getTeacherAccess, subTeacherProfile, requestTeacherAccess, subTeacherRequests, setTeacherStatus,
} from '../lib/api'
import { useAuth, useSub, useLocal, navigate } from '../lib/hooks'
import { ymd, weekStart, prettyDate, hm } from '../lib/date'
import { CLASS_OBJECTS, MISSION_ICONS, THEMES, classLevel, stageIndex, APP_NAME } from '../lib/config'
import { Button, Card, Badge, Modal, Spinner, Empty, Field, Input, Toggle, ProgressBar, inputCls, cx, useToast, authErrorMessage } from '../components/ui'
import { ReviewList } from '../components/ReviewList'
import { QR, joinUrl } from '../components/QR'

export default function TeacherApp() {
  const user = useAuth()
  if (user === undefined) return <Spinner />
  if (!user || user.anonymous) return <TeacherAuth />
  return <TeacherGate key={user.uid} user={user} />
}

// ───────────────────────── 사용 승인 관문 ─────────────────────────
function TeacherGate({ user: initialUser }) {
  const [user, setUser] = useState(initialUser)
  const [access, setAccess] = useState(null)
  const [profile] = useSub(isDemoMode ? null : (cb, e) => subTeacherProfile(user.uid, cb, e), [user.uid])
  useEffect(() => {
    getTeacherAccess(user.uid).then(setAccess).catch(() => setAccess({ admin: false, status: null }))
  }, [user.uid])

  if (!access) return <Spinner />
  const status = isDemoMode ? 'approved' : profile === undefined ? access.status : profile?.status || null
  if (access.admin || status === 'approved') return <TeacherShell user={user} admin={access.admin} />
  if (user.provider === 'password' && !user.emailVerified) return <VerifyEmail user={user} onVerified={setUser} />
  if (!status) return <RequestAccess user={user} />
  return <PendingAccess status={status} profile={profile || access.profile} />
}

function GateCard({ emoji, title, children }) {
  return (
    <div className="min-h-full grid place-items-center dotted-bg p-4">
      <Card className="w-full max-w-md p-8">
        <div className="text-center">
          <div className="text-5xl">{emoji}</div>
          <h1 className="mt-2 font-display text-3xl">{title}</h1>
        </div>
        {children}
        <button onClick={() => db.signOut()} className="mt-6 w-full text-center text-sm text-slate-400 underline">다른 계정으로 로그인</button>
      </Card>
    </div>
  )
}

function VerifyEmail({ user, onVerified }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const check = async () => {
    setBusy(true)
    try {
      const u = await db.reloadUser()
      if (u?.emailVerified) onVerified(u)
      else toast('아직 인증되지 않았어요. 메일의 링크를 눌러 주세요', 'error')
    } finally { setBusy(false) }
  }
  return (
    <GateCard emoji="📧" title="이메일을 인증해 주세요">
      <p className="mt-3 text-center text-slate-600">
        <b>{user.email}</b>(으)로 인증 메일을 보냈어요.<br />메일의 링크를 누른 뒤 아래 버튼을 눌러 주세요.
      </p>
      <p className="mt-2 text-center text-xs text-slate-400">메일이 안 보이면 스팸함도 확인해 주세요.</p>
      <Button className="mt-6 w-full" onClick={check} loading={busy}><MailCheck size={18} /> 인증했어요</Button>
      <Button variant="secondary" className="mt-3 w-full" onClick={() => db.sendVerification().then(() => toast('인증 메일을 다시 보냈어요')).catch((e) => toast(authErrorMessage(e), 'error'))}>
        인증 메일 다시 보내기
      </Button>
    </GateCard>
  )
}

function RequestAccess({ user }) {
  const toast = useToast()
  const [f, setF] = useState({ name: user.name || '', school: '', note: '' })
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try { await requestTeacherAccess(user, f) } catch (e2) { toast(authErrorMessage(e2), 'error'); setBusy(false) }
  }
  return (
    <GateCard emoji="🙋" title="사용 신청">
      <p className="mt-2 text-center text-slate-500 text-sm">{APP_NAME}는 관리자가 승인한 선생님만 학급을 만들 수 있어요.<br />아래 정보를 보내면 관리자가 확인 후 승인해요.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label="이메일"><Input value={user.email || ''} disabled /></Field>
        <Field label="이름"><Input required maxLength={20} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="예: 홍길동" /></Field>
        <Field label="학교 / 소속"><Input required maxLength={40} value={f.school} onChange={(e) => setF({ ...f, school: e.target.value })} placeholder="예: 햇살초등학교" /></Field>
        <Field label="관리자에게 남길 말 (선택)"><Input maxLength={80} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="예: 12월 연수 참가자입니다" /></Field>
        <Button className="w-full" loading={busy}>신청하기</Button>
      </form>
    </GateCard>
  )
}

function PendingAccess({ status, profile }) {
  if (status === 'rejected') {
    return (
      <GateCard emoji="🚫" title="사용이 승인되지 않았어요">
        <p className="mt-3 text-center text-slate-600">관리자가 사용을 허가하지 않았거나 중지했어요.<br />필요하면 관리자에게 문의해 주세요.</p>
      </GateCard>
    )
  }
  return (
    <GateCard emoji="⏳" title="승인을 기다리고 있어요">
      <p className="mt-3 text-center text-slate-600">신청이 접수됐어요. 관리자가 승인하면<br /><b>이 화면이 자동으로 바뀌어요.</b></p>
      {profile && (
        <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
          <p><b>{profile.name}</b> · {profile.school}</p>
          <p className="text-slate-400">{profile.email}</p>
        </div>
      )}
    </GateCard>
  )
}

// ───────────────────────── 로그인 ─────────────────────────
function TeacherAuth() {
  const toast = useToast()
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState(isDemoMode ? DEMO.email : '')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [findOpen, setFindOpen] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErr('')
    try {
      if (mode === 'login') await db.signInEmail(email.trim(), pw)
      else await db.signUpEmail(email.trim(), pw)
    } catch (e2) { setErr(authErrorMessage(e2)) } finally { setBusy(false) }
  }
  const google = async () => {
    try { await db.signInGoogle() } catch (e) { toast(authErrorMessage(e), 'error') }
  }
  return (
    <div className="min-h-full grid place-items-center dotted-bg p-4">
      <div className="w-full max-w-md">
        <button onClick={() => navigate('/')} className="mb-4 inline-flex items-center gap-1 font-bold text-slate-500"><Home size={18} /> 처음으로</button>
        <Card className="p-8">
          <div className="text-center">
            <div className="text-5xl">🧑‍🏫</div>
            <h1 className="mt-2 font-display text-3xl">선생님 {mode === 'login' ? '로그인' : '가입하기'}</h1>
            <p className="text-slate-500 text-sm mt-1">{APP_NAME} 학급을 만들고 관리해요</p>
          </div>
          <div className="mt-6 grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
            {['login', 'signup'].map((m) => (
              <button key={m} onClick={() => { setMode(m); setErr('') }} className={cx('h-10 rounded-xl font-bold transition', mode === m ? 'bg-white shadow text-slate-800' : 'text-slate-500')}>
                {m === 'login' ? '로그인' : '새로 가입'}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="mt-5 space-y-4">
            <Field label="이메일"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
            <Field label="비밀번호" hint={mode === 'signup' ? '6자 이상' : isDemoMode ? `예시 계정 비밀번호: ${DEMO.pw}` : ''}>
              <Input type="password" required value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            </Field>
            {err && <p className="text-sm font-bold text-rose-500">{err}</p>}
            {mode === 'signup' && !isDemoMode && <p className="text-xs text-slate-500">가입하면 인증 메일이 가요. 메일 인증 후 사용 신청을 보내면, 관리자가 승인한 뒤부터 학급을 만들 수 있어요.</p>}
            <Button className="w-full" loading={busy}>{mode === 'login' ? '로그인' : '가입하고 시작하기'}</Button>
            {mode === 'login' && !isDemoMode && (
              <Button type="button" variant="ghost" className="w-full" onClick={() => setFindOpen(true)}>
                <KeyRound size={18} /> 아이디·비밀번호 찾기
              </Button>
            )}
          </form>
          {!isDemoMode && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />또는<span className="h-px flex-1 bg-slate-200" /></div>
              <Button variant="secondary" className="w-full" onClick={google}>
                <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
                Google 계정으로 계속하기
              </Button>
            </>
          )}
        </Card>
      </div>
      <FindAccount open={findOpen} onClose={() => setFindOpen(false)} initialEmail={email} />
    </div>
  )
}

function FindAccount({ open, onClose, initialEmail }) {
  const toast = useToast()
  const [email, setEmail] = useState(initialEmail || '')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  useEffect(() => { if (open) { setEmail(initialEmail || ''); setSent(false) } }, [open, initialEmail])
  const send = async (e) => {
    e.preventDefault()
    setBusy(true)
    try { await db.resetPassword(email.trim()); setSent(true) }
    catch (e2) { toast(authErrorMessage(e2), 'error') }
    finally { setBusy(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title="아이디·비밀번호 찾기">
      <div className="rounded-2xl bg-sky-50 p-4">
        <p className="font-bold text-sky-900">🆔 아이디</p>
        <p className="mt-1 text-sm leading-relaxed text-sky-900/80">
          아이디는 <b>가입할 때 쓴 이메일 주소</b>예요. (학교 메일, 개인 메일 등)<br />
          <b>Google 계정으로 가입했다면</b> 로그인 화면의 [Google 계정으로 계속하기]를 누르면 돼요.<br />
          어떤 메일로 가입했는지 모르겠으면 관리자에게 이름으로 물어보세요. 관리자는 가입 메일을 확인할 수 있어요.
        </p>
      </div>
      <div className="mt-4 rounded-2xl bg-amber-50 p-4">
        <p className="font-bold text-amber-900">🔑 비밀번호</p>
        <p className="mt-1 text-sm leading-relaxed text-amber-900/80">
          비밀번호는 암호화돼 있어서 <b>관리자도 볼 수 없어요.</b> 대신 메일로 새 비밀번호를 정할 수 있어요.
        </p>
        {sent ? (
          <div className="mt-3 rounded-xl bg-white p-3 text-sm text-slate-700">
            ✅ <b>{email}</b>(으)로 가입돼 있다면 비밀번호 재설정 메일이 가요.<br />
            메일의 링크에서 새 비밀번호를 정한 뒤 다시 로그인하세요. 메일이 안 보이면 <b>스팸함</b>도 확인해 주세요.
          </div>
        ) : (
          <form onSubmit={send} className="mt-3 flex flex-col sm:flex-row gap-2">
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="가입한 이메일" autoComplete="email" />
            <Button variant="sun" className="shrink-0" loading={busy}>재설정 메일 받기</Button>
          </form>
        )}
      </div>
    </Modal>
  )
}

// ───────────────────────── 셸 ─────────────────────────
function TeacherShell({ user, admin }) {
  const [classes, setClasses] = useState(null)
  const [selected, setSelected] = useLocal('ssuk:teacherClass', null)
  const [creating, setCreating] = useState(false)
  const [tab, setTab] = useState('today')
  const [menu, setMenu] = useState(false)

  const reload = async () => {
    const rows = await listMyClasses(user.uid)
    rows.sort((a, b) => a.createdAt - b.createdAt)
    setClasses(rows)
    return rows
  }
  useEffect(() => { reload().catch((e) => { console.error(e); setClasses([]) }) }, [user.uid]) // eslint-disable-line

  if (!classes) return <Spinner />
  const current = classes.find((c) => c.id === selected) || classes[0]

  if (admin && !isDemoMode && !current && !creating && tab === 'admin') {
    return (
      <div className="min-h-full bg-slate-50">
        <div className="mx-auto max-w-6xl px-4 pt-6 flex justify-between items-center">
          <Button variant="secondary" size="sm" onClick={() => setTab('today')}>← 학급 만들기</Button>
          <Button variant="ghost" size="sm" onClick={() => db.signOut()}><LogOut size={18} /></Button>
        </div>
        <AdminTab me={user} />
      </div>
    )
  }
  if (!current || creating) {
    return (
      <CreateClass
        onAdmin={admin && !isDemoMode ? () => { setCreating(false); setTab('admin') } : null}
        first={!classes.length}
        onCancel={classes.length ? () => setCreating(false) : null}
        onCreate={async (data) => {
          const id = await createClass(user.uid, data)
          await reload(); setSelected(id); setCreating(false); setTab('students')
        }}
      />
    )
  }

  const tabs = [
    { id: 'today', label: '오늘', icon: LayoutDashboard },
    { id: 'missions', label: '미션', icon: ListChecks },
    { id: 'students', label: '학생 명단', icon: Users },
    { id: 'records', label: '기록·통계', icon: BarChart3 },
    { id: 'settings', label: '설정', icon: Settings },
    ...(admin && !isDemoMode ? [{ id: 'admin', label: '선생님 관리', icon: ShieldCheck }] : []),
  ]

  return (
    <div className="min-h-full bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 h-16">
          <span className="text-3xl">🌳</span>
          <div className="relative">
            <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-1 rounded-xl px-2 py-1 hover:bg-slate-100">
              <span className="text-left">
                <span className="block text-xs font-bold text-emerald-600">{current.code}</span>
                <span className="block font-display text-xl leading-tight">{current.name}</span>
              </span>
              <ChevronDown size={18} className="text-slate-400" />
            </button>
            {menu && (
              <div className="absolute left-0 top-14 w-64 rounded-2xl bg-white p-2 shadow-xl ring-1 ring-slate-200" onMouseLeave={() => setMenu(false)}>
                {classes.map((c) => (
                  <button key={c.id} onClick={() => { setSelected(c.id); setMenu(false) }} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-50">
                    <span><span className="block font-bold">{c.name}</span><span className="text-xs text-slate-400">{c.code}</span></span>
                    {c.id === current.id && <Check size={18} className="text-emerald-500" />}
                  </button>
                ))}
                <button onClick={() => { setCreating(true); setMenu(false) }} className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 font-bold text-emerald-600 hover:bg-emerald-50"><Plus size={18} /> 새 학급 만들기</button>
              </div>
            )}
          </div>
          <div className="flex-1" />
          <Button variant="violet" size="sm" onClick={() => window.open(`#/tv/${current.id}`, '_blank')}><Tv size={16} /> <span className="hidden sm:inline">교실 TV 열기</span></Button>
          <Button variant="ghost" size="sm" onClick={() => db.signOut()} aria-label="로그아웃"><LogOut size={18} /></Button>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 scroll-thin">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={cx('flex shrink-0 items-center gap-1.5 border-b-[3px] px-3 py-2.5 font-bold transition', tab === t.id ? 'border-emerald-500 text-emerald-700' : 'border-transparent text-slate-500 hover:text-slate-800')}>
              <t.icon size={18} /> {t.label}
            </button>
          ))}
        </nav>
      </header>
      {tab === 'admin' ? <AdminTab me={user} /> : <ClassWorkspace key={current.id} classId={current.id} tab={tab} setTab={setTab} onClassDeleted={reload} />}
    </div>
  )
}

function ClassWorkspace({ classId, tab, setTab }) {
  const [cls] = useSub((cb, e) => subClass(classId, cb, e), [classId])
  const [students] = useSub((cb, e) => subStudents(classId, cb, e), [classId])
  const [missions] = useSub((cb, e) => subMissions(classId, cb, e), [classId])
  if (!cls || !students || !missions) return <Spinner />
  const props = { classId, cls, students, missions, setTab }
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      {tab === 'today' && <TodayTab {...props} />}
      {tab === 'missions' && <MissionsTab {...props} />}
      {tab === 'students' && <StudentsTab {...props} />}
      {tab === 'records' && <RecordsTab {...props} />}
      {tab === 'settings' && <SettingsTab {...props} />}
    </main>
  )
}

// ───────────────────────── 학급 만들기 ─────────────────────────
function CreateClass({ first, onCreate, onCancel, onAdmin }) {
  const toast = useToast()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [theme, setTheme] = useState('tree')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try { await onCreate({ name: name.trim(), code, theme }) } catch (e2) { toast(e2.message, 'error'); setBusy(false) }
  }
  return (
    <div className="min-h-full dotted-bg grid place-items-center p-4">
      <Card className="w-full max-w-xl p-8">
        <div className="text-center">
          <div className="text-5xl">🏫</div>
          <h1 className="mt-2 font-display text-3xl">{first ? '첫 학급을 만들어 볼까요?' : '새 학급 만들기'}</h1>
          <p className="text-slate-500 mt-1">만든 뒤 학생 명단을 등록하면 바로 시작할 수 있어요</p>
        </div>
        <form onSubmit={submit} className="mt-6 space-y-5">
          <Field label="학급 이름"><Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 햇살초 4학년 2반" /></Field>
          <Field label="학급 코드 (선택)" hint="비워 두면 헷갈리지 않는 6자리 코드를 자동으로 만들어요. 영문·숫자만 쓸 수 있어요.">
            <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="예: CLASS2026" maxLength={12} className="font-display tracking-widest" />
          </Field>
          <div>
            <p className="mb-1.5 text-sm font-bold text-slate-600">우리 반 공동 목표</p>
            <ClassThemePicker value={theme} onChange={setTheme} />
          </div>
          <div className="flex gap-3">
            {onCancel && <Button type="button" variant="secondary" onClick={onCancel}>취소</Button>}
            <Button className="flex-1" loading={busy}>학급 만들기</Button>
          </div>
          <p className="text-center text-xs text-slate-400">예시 미션 6개가 함께 만들어져요. 언제든 고칠 수 있어요.</p>
        </form>
        {onAdmin && <Button variant="soft" className="mt-4 w-full" onClick={onAdmin}><ShieldCheck size={18} /> 선생님 사용 신청 관리</Button>}
      </Card>
    </div>
  )
}

function ClassThemePicker({ value, onChange }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {Object.values(CLASS_OBJECTS).map((o) => (
        <button type="button" key={o.id} onClick={() => onChange(o.id)} className={cx('rounded-2xl bg-gradient-to-br p-3 text-center ring-4 transition', o.bg, value === o.id ? 'ring-emerald-400' : 'ring-transparent')}>
          <span className="block text-4xl">{o.stages[4].emoji}</span>
          <span className="mt-1 block font-bold text-slate-700">{o.name}</span>
        </button>
      ))}
    </div>
  )
}

// ───────────────────────── 오늘 ─────────────────────────
function TodayTab({ classId, cls, students, setTab }) {
  const toast = useToast()
  const today = ymd()
  const [logs] = useSub((cb, e) => subLogsOn(classId, today, cb, e), [classId, today])
  const [pending] = useSub((cb, e) => subPendingLogs(classId, cb, e), [classId])
  const [day] = useSub((cb, e) => subDay(classId, today, cb, e), [classId, today])
  const participants = new Set(day?.participants || [])
  const rate = students.length ? participants.size / students.length : 0
  const lv = classLevel(cls.totalExp)
  const obj = CLASS_OBJECTS[cls.theme] || CLASS_OBJECTS.tree
  const notYet = students.filter((s) => !participants.has(s.id))
  const studentUrl = joinUrl(cls.code)
  const copy = (t) => navigator.clipboard?.writeText(t).then(() => toast('복사했어요'))

  if (!students.length) {
    return (
      <Card className="p-8">
        <Empty emoji="📝" title="먼저 학생 명단을 등록해 주세요" desc="번호·이름·PIN을 한 번에 붙여넣을 수 있어요">
          <Button onClick={() => setTab('students')}><Users size={18} /> 학생 명단 등록하기</Button>
        </Empty>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="font-display text-3xl">{prettyDate(today)}</h1>
        <p className="text-slate-500">실시간으로 업데이트돼요</p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="오늘 참여" value={`${participants.size} / ${students.length}명`} sub={<ProgressBar value={rate * 100} height="h-2" barClass={rate >= 0.8 ? 'from-amber-300 to-orange-400' : 'from-sky-400 to-violet-400'} />} />
        <Stat label="참여율" value={`${Math.round(rate * 100)}%`} sub={day?.comboTriggered ? '🌈 80% 콤보 달성!' : '80% 달성 시 보너스'} />
        <Stat label="승인 대기" value={`${pending?.length ?? '-'}건`} sub="부장 학생 또는 선생님이 승인" />
        <Stat label={`우리 반 ${obj.name}`} value={`Lv.${lv.level}`} sub={`누적 에너지 ${cls.totalExp.toLocaleString()}`} />
      </div>

      <Card className="p-5 flex flex-col md:flex-row gap-4 md:items-center bg-gradient-to-r from-emerald-50 to-sky-50">
        <div className="flex-1">
          <p className="font-bold text-slate-700">학생 접속 안내</p>
          <p className="text-sm text-slate-500">QR을 찍거나 아래 주소로 접속하면 학급 코드가 자동으로 입력돼요 → 이름 선택 → PIN 4자리.<br />교실 TV 화면 왼쪽 위 QR을 누르면 크게 보여요.</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="rounded-xl bg-white px-3 py-1.5 text-sm ring-1 ring-slate-200">{studentUrl}</code>
            <Button variant="secondary" size="sm" onClick={() => copy(studentUrl)}><Copy size={14} /> 주소 복사</Button>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
          <QR text={studentUrl} size={96} />
          <div className="text-center">
            <p className="text-xs font-bold text-slate-400">학급 코드</p>
            <p className="font-display text-4xl tracking-widest text-emerald-700">{cls.code}</p>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section>
          <h2 className="font-display text-2xl mb-3">승인 대기 미션</h2>
          {!pending ? <Spinner /> : <ReviewList classId={classId} logs={pending} reviewer="선생님" emptyText="승인할 미션이 없어요" />}
        </section>
        <section className="space-y-6">
          <Card className="p-5">
            <h2 className="font-display text-xl mb-3">아직 참여하지 않은 친구 <span className="text-slate-400">{notYet.length}</span></h2>
            {notYet.length === 0 ? <p className="text-emerald-600 font-bold">모두 참여했어요! 🎉</p> : (
              <div className="flex flex-wrap gap-1.5">
                {notYet.map((s) => <span key={s.id} className="rounded-xl bg-slate-100 px-2.5 py-1 text-sm font-bold text-slate-600">{s.number}. {s.name}</span>)}
              </div>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="font-display text-xl mb-3">오늘의 기록</h2>
            {!logs ? <Spinner /> : logs.length === 0 ? <p className="text-slate-400">아직 기록이 없어요</p> : (
              <ul className="space-y-2 max-h-96 overflow-y-auto scroll-thin pr-1">
                {logs.map((l) => <LogRow key={l.id} l={l} />)}
              </ul>
            )}
          </Card>
        </section>
      </div>
    </div>
  )
}

function Stat({ label, value, sub }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-bold text-slate-500">{label}</p>
      <p className="font-display text-3xl mt-1">{value}</p>
      <div className="mt-2 text-xs text-slate-400">{sub}</div>
    </Card>
  )
}

const STATUS = {
  APPROVED: { t: '완료', c: 'bg-emerald-100 text-emerald-700' },
  PENDING: { t: '대기', c: 'bg-sky-100 text-sky-700' },
  REJECTED: { t: '반려', c: 'bg-rose-100 text-rose-700' },
}
function LogRow({ l }) {
  return (
    <li className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2">
      <span className="text-xl">{l.missionIcon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm"><b>{l.studentNumber}. {l.studentName}</b> · {l.missionTitle}</p>
        {(l.emoji || l.comment) && <p className="text-sm text-slate-600">{l.emoji} {l.comment}</p>}
      </div>
      <div className="text-right shrink-0">
        <Badge className={STATUS[l.status]?.c}>{STATUS[l.status]?.t}</Badge>
        <p className="text-[11px] text-slate-400 mt-0.5">{hm(l.timestamp)}</p>
      </div>
    </li>
  )
}

// ───────────────────────── 미션 ─────────────────────────
function MissionsTab({ classId, cls, missions }) {
  const toast = useToast()
  const [editing, setEditing] = useState(null) // null | {} | mission
  const [delTarget, setDelTarget] = useState(null)
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="font-display text-3xl">미션 관리</h1>
          <p className="text-slate-500 text-sm">켜진 미션만 학생 화면에 보여요. 하루 1번(일일) 또는 주 1번(주간) 인증할 수 있어요.</p>
        </div>
        <Button onClick={() => setEditing({})}><Plus size={18} /> 미션 추가</Button>
      </div>
      {missions.length === 0 ? <Card><Empty emoji="📋" title="미션이 없어요" desc="첫 미션을 추가해 보세요" /></Card> : (
        <div className="grid gap-3 md:grid-cols-2">
          {missions.map((m) => (
            <Card key={m.id} className={cx('p-4 flex gap-3', m.active === false && 'opacity-60')}>
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-lime-50 text-3xl">{m.icon || '⭐'}</span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg">{m.title}</p>
                <p className="text-sm text-slate-500 truncate">{m.desc}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <Badge className="bg-amber-100 text-amber-700">+{m.exp}</Badge>
                  {m.type === 'APPROVAL' ? <Badge className="bg-sky-100 text-sky-700">승인: {m.approverTag || '선생님'}</Badge> : <Badge className="bg-lime-100 text-lime-700">즉시 성장</Badge>}
                  <Badge className="bg-violet-100 text-violet-700">{m.period === 'WEEKLY' ? '주간' : '일일'}</Badge>
                  {m.requireComment && <Badge className="bg-slate-100 text-slate-600">소감 필수</Badge>}
                </div>
              </div>
              <div className="flex flex-col items-end justify-between gap-2">
                <Toggle checked={m.active !== false} onChange={(v) => updateMission(classId, m.id, { active: v }).then(() => toast(v ? '미션을 켰어요' : '미션을 껐어요'))} label="활성화" />
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => setEditing(m)} aria-label="수정"><Pencil size={16} /></Button>
                  <Button variant="ghost" size="icon" onClick={() => setDelTarget(m)} aria-label="삭제"><Trash2 size={16} className="text-rose-500" /></Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      {editing && <MissionForm cls={cls} initial={editing} onClose={() => setEditing(null)} onSave={async (data) => {
        if (editing.id) await updateMission(classId, editing.id, data); else await addMission(classId, data)
        toast('저장했어요'); setEditing(null)
      }} />}
      <Confirm open={!!delTarget} title="미션을 삭제할까요?" desc={`'${delTarget?.title}' 미션이 사라져요. 지난 기록은 남아 있어요.`} onClose={() => setDelTarget(null)}
        onOk={async () => { await deleteMission(classId, delTarget.id); setDelTarget(null); toast('삭제했어요') }} />
    </div>
  )
}

function MissionForm({ cls, initial, onClose, onSave }) {
  const [f, setF] = useState({
    title: '', desc: '', type: 'INSTANT', approverTag: '', exp: 10, requireComment: true, period: 'DAILY', active: true, icon: '⭐', ...initial,
  })
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    const { id, createdAt, order, ...data } = f // eslint-disable-line no-unused-vars
    try { await onSave({ ...data, exp: Math.max(1, Math.min(100, Number(data.exp) || 10)), approverTag: data.type === 'APPROVAL' ? data.approverTag : '' }) } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title={initial.id ? '미션 수정' : '새 미션'} size="lg">
      <form onSubmit={save} className="space-y-5">
        <div>
          <p className="mb-1.5 text-sm font-bold text-slate-600">아이콘</p>
          <div className="flex flex-wrap gap-1.5">
            {MISSION_ICONS.map((i) => (
              <button type="button" key={i} onClick={() => set('icon')(i)} className={cx('h-11 w-11 rounded-xl text-2xl ring-2', f.icon === i ? 'bg-emerald-50 ring-emerald-400' : 'bg-slate-50 ring-transparent')}>{i}</button>
            ))}
          </div>
        </div>
        <Field label="미션 이름"><Input required maxLength={20} value={f.title} onChange={(e) => set('title')(e.target.value)} placeholder="예: 아침 독서 10분" /></Field>
        <Field label="설명 (학생에게 보여요)"><Input maxLength={40} value={f.desc} onChange={(e) => set('desc')(e.target.value)} placeholder="예: 좋아하는 책을 10분 동안 읽어요" /></Field>
        <div>
          <p className="mb-1.5 text-sm font-bold text-slate-600">인증 방식</p>
          <div className="grid grid-cols-2 gap-3">
            <Choice on={f.type === 'INSTANT'} onClick={() => set('type')('INSTANT')} title="⚡ 즉시 성장형" desc="꾹 누르면 바로 경험치가 올라요" />
            <Choice on={f.type === 'APPROVAL'} onClick={() => set('type')('APPROVAL')} title="✅ 승인 필요형" desc="부장 학생이 확인한 뒤 올라요" />
          </div>
        </div>
        {f.type === 'APPROVAL' && (
          <Field label="승인 담당" hint="해당 부서 권한을 가진 학생과 선생님이 승인할 수 있어요">
            <select value={f.approverTag} onChange={(e) => set('approverTag')(e.target.value)} className={inputCls}>
              <option value="">선생님만</option>
              {(cls.departments || []).map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </Field>
        )}
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label="지급 경험치">
            <div className="flex gap-1.5">
              {[5, 10, 15, 20, 30].map((n) => (
                <button type="button" key={n} onClick={() => set('exp')(n)} className={cx('h-12 flex-1 rounded-xl font-bold ring-2', Number(f.exp) === n ? 'bg-amber-50 ring-amber-400 text-amber-700' : 'bg-slate-50 ring-transparent')}>{n}</button>
              ))}
            </div>
          </Field>
          <Field label="주기">
            <div className="grid grid-cols-2 gap-1.5">
              {[['DAILY', '하루 1번'], ['WEEKLY', '주 1번']].map(([v, t]) => (
                <button type="button" key={v} onClick={() => set('period')(v)} className={cx('h-12 rounded-xl font-bold ring-2', f.period === v ? 'bg-violet-50 ring-violet-400 text-violet-700' : 'bg-slate-50 ring-transparent')}>{t}</button>
              ))}
            </div>
          </Field>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-slate-50 p-4">
          <div><p className="font-bold">한 줄 소감 필수</p><p className="text-sm text-slate-500">끄면 기분 이모지만 골라도 돼요</p></div>
          <Toggle checked={f.requireComment} onChange={set('requireComment')} label="소감 필수" />
        </div>
        <div className="flex gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>취소</Button>
          <Button className="flex-1" loading={busy}>저장하기</Button>
        </div>
      </form>
    </Modal>
  )
}

function Choice({ on, onClick, title, desc }) {
  return (
    <button type="button" onClick={onClick} className={cx('rounded-2xl p-4 text-left ring-2 transition', on ? 'bg-emerald-50 ring-emerald-400' : 'bg-slate-50 ring-transparent hover:ring-slate-200')}>
      <p className="font-bold">{title}</p>
      <p className="text-sm text-slate-500">{desc}</p>
    </button>
  )
}

function Confirm({ open, title, desc, onClose, onOk, okText = '삭제', variant = 'danger' }) {
  const [busy, setBusy] = useState(false)
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <p className="text-slate-600">{desc}</p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={onClose}>취소</Button>
        <Button variant={variant} loading={busy} onClick={async () => { setBusy(true); try { await onOk() } finally { setBusy(false) } }}>{okText}</Button>
      </div>
    </Modal>
  )
}

// ───────────────────────── 학생 명단 ─────────────────────────
function StudentsTab({ classId, cls, students }) {
  const toast = useToast()
  const [bulk, setBulk] = useState(false)
  const [delTarget, setDelTarget] = useState(null)
  const [nf, setNf] = useState({ number: '', name: '', pin: '' })
  const nextNo = students.length ? Math.max(...students.map((s) => s.number)) + 1 : 1
  const depts = cls.departments || []

  const add = async (e) => {
    e.preventDefault()
    try {
      await addStudent(classId, { number: nf.number || nextNo, name: nf.name, pin: nf.pin || '0000' })
      setNf({ number: '', name: '', pin: '' })
      toast(`${nf.name} 학생을 추가했어요`)
    } catch (e2) { toast(e2.message, 'error') }
  }
  const save = (s, data) => updateStudent(classId, s.id, data).catch((e) => toast(e.message, 'error'))
  const toggleAuth = (s, d) => {
    const has = (s.authorities || []).includes(d)
    save(s, { authorities: has ? s.authorities.filter((x) => x !== d) : [...(s.authorities || []), d] })
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="font-display text-3xl">학생 명단 <span className="text-slate-400 text-2xl">{students.length}명</span></h1>
          <p className="text-slate-500 text-sm">칸을 눌러 바로 고칠 수 있어요. 부서를 켜면 그 학생에게 [승인 관리] 탭이 생겨요.</p>
        </div>
        <Button variant="secondary" onClick={() => setBulk(true)}><Upload size={18} /> 한꺼번에 등록</Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto scroll-thin">
          <table className="w-full min-w-[820px] text-left">
            <thead className="bg-slate-50 text-sm text-slate-500">
              <tr>
                <th className="px-3 py-3 w-20">번호</th>
                <th className="px-3 py-3 w-36">이름</th>
                <th className="px-3 py-3 w-28">PIN</th>
                <th className="px-3 py-3">승인 권한 (부서)</th>
                <th className="px-3 py-3 w-40">파트너</th>
                <th className="px-3 py-3 w-28 text-right">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => {
                const t = THEMES[s.currentTheme]
                return (
                  <tr key={s.id} className="hover:bg-lime-50/40">
                    <td className="px-3 py-2"><CellInput type="number" value={s.number} onSave={(v) => save(s, { number: Number(v) || s.number })} className="w-16" /></td>
                    <td className="px-3 py-2"><CellInput value={s.name} onSave={(v) => v.trim() && save(s, { name: v.trim() })} /></td>
                    <td className="px-3 py-2"><CellInput value={s.pin} inputMode="numeric" maxLength={4} validate={(v) => /^\d{4}$/.test(v)} onSave={(v) => save(s, { pin: v })} className="w-20 font-mono tracking-widest" /></td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {depts.map((d) => {
                          const on = (s.authorities || []).includes(d)
                          return (
                            <button key={d} onClick={() => toggleAuth(s, d)} className={cx('rounded-full px-2.5 py-1 text-xs font-bold ring-1 transition', on ? 'bg-sky-500 text-white ring-sky-500' : 'bg-white text-slate-400 ring-slate-200 hover:ring-sky-300')}>
                              {on && '✓ '}{d}
                            </button>
                          )
                        })}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{t ? t.stages[stageIndex(s.currentExp)].emoji : '—'}</span>
                        <div className="flex-1">
                          <ProgressBar value={s.currentExp} height="h-1.5" />
                          <p className="text-[11px] text-slate-400 mt-0.5">{s.currentExp}% · 도감 {s.collection?.length || 0}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <Button variant="ghost" size="icon" title="PIN 0000으로 초기화" onClick={() => resetPin(classId, s.id).then(() => toast(`${s.name}의 PIN을 0000으로 바꿨어요`))}><KeyRound size={16} /></Button>
                      <Button variant="ghost" size="icon" title="삭제(전출)" onClick={() => setDelTarget(s)}><Trash2 size={16} className="text-rose-500" /></Button>
                    </td>
                  </tr>
                )
              })}
              <tr className="bg-emerald-50/50">
                <td colSpan={6} className="px-3 py-3">
                  <form onSubmit={add} className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-emerald-700 mr-1">+ 학생 추가</span>
                    <Input type="number" placeholder={String(nextNo)} value={nf.number} onChange={(e) => setNf({ ...nf, number: e.target.value })} className="!h-10 !w-20" aria-label="번호" />
                    <Input required placeholder="이름" value={nf.name} onChange={(e) => setNf({ ...nf, name: e.target.value })} className="!h-10 !w-36" aria-label="이름" />
                    <Input placeholder="PIN (0000)" inputMode="numeric" maxLength={4} value={nf.pin} onChange={(e) => setNf({ ...nf, pin: e.target.value.replace(/\D/g, '') })} className="!h-10 !w-28" aria-label="PIN" />
                    <Button size="sm" className="h-10">추가</Button>
                  </form>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
      {students.length === 0 && <p className="mt-4 text-center text-slate-500">명단이 비어 있어요. <b>한꺼번에 등록</b>으로 엑셀에서 복사해 붙여넣을 수 있어요.</p>}

      {bulk && <BulkModal classId={classId} nextNo={nextNo} onClose={() => setBulk(false)} />}
      <Confirm open={!!delTarget} title="학생을 삭제할까요?" desc={`${delTarget?.number}번 ${delTarget?.name} 학생을 명단에서 지워요 (전출 처리). 지난 기록은 남아요.`}
        onClose={() => setDelTarget(null)} onOk={async () => { await deleteStudent(classId, delTarget.id); setDelTarget(null); toast('삭제했어요') }} />
    </div>
  )
}

function CellInput({ value, onSave, validate, className, ...p }) {
  const [v, setV] = useState(String(value ?? ''))
  useEffect(() => setV(String(value ?? '')), [value])
  const commit = () => {
    if (v === String(value ?? '')) return
    if (validate && !validate(v)) { setV(String(value ?? '')); return }
    onSave(v)
  }
  return (
    <input
      {...p}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setV(String(value ?? '')); e.currentTarget.blur() } }}
      className={cx('h-10 w-full rounded-xl border-2 border-transparent bg-transparent px-2 font-bold outline-none hover:border-slate-200 focus:border-emerald-400 focus:bg-white', className)}
    />
  )
}

function BulkModal({ classId, nextNo, onClose }) {
  const toast = useToast()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const { rows, errors } = useMemo(() => {
    const r = parseRoster(text)
    // 번호 없는 줄은 기존 명단 다음 번호부터
    if (r.rows.length && !/^\s*\d/.test(text.trim())) r.rows.forEach((x, i) => (x.number = nextNo + i))
    return r
  }, [text, nextNo])
  const onFile = async (e) => {
    const file = e.target.files?.[0]
    if (file) setText(await file.text())
  }
  const submit = async () => {
    setBusy(true)
    try { await bulkAddStudents(classId, rows); toast(`${rows.length}명을 등록했어요`); onClose() } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title="학생 한꺼번에 등록" size="lg">
      <p className="text-slate-600 text-sm">한 줄에 한 명씩 <b>번호 이름 PIN</b> 순서로 적어 주세요. 쉼표(CSV)·탭(엑셀 복사)·띄어쓰기 모두 괜찮아요. PIN을 비우면 <b>0000</b>이 돼요.</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={9}
        placeholder={'1 김하늘 1234\n2 이도윤 5678\n3,박서연,2468\n4\t최지호'}
        className="mt-3 w-full rounded-2xl border-2 border-slate-200 p-4 font-mono outline-none focus:border-emerald-400"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2 rounded-2xl bg-amber-50 p-3 text-sm">
        <span className="font-bold text-amber-800">연수·실습용 빠른 생성</span>
        <QuickGen nextNo={nextNo} onMake={setText} />
      </div>
      <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-emerald-700">
        <Upload size={16} /> CSV/텍스트 파일 불러오기
        <input type="file" accept=".csv,.txt,text/csv,text/plain" className="hidden" onChange={onFile} />
      </label>
      {errors.length > 0 && <ul className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-600">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      {rows.length > 0 && (
        <div className="mt-3 rounded-2xl bg-slate-50 p-3 max-h-40 overflow-y-auto scroll-thin">
          <p className="text-sm font-bold text-slate-600 mb-1">미리보기 {rows.length}명</p>
          <div className="flex flex-wrap gap-1.5">
            {rows.map((r, i) => <span key={i} className="rounded-lg bg-white px-2 py-0.5 text-sm ring-1 ring-slate-200">{r.number}. {r.name} <span className="text-slate-400 font-mono">{r.pin}</span></span>)}
          </div>
        </div>
      )}
      <div className="mt-5 flex gap-3">
        <Button variant="secondary" onClick={onClose}>취소</Button>
        <Button className="flex-1" disabled={!rows.length || errors.length > 0} loading={busy} onClick={submit}>{rows.length}명 등록하기</Button>
      </div>
    </Modal>
  )
}

function QuickGen({ nextNo, onMake }) {
  const [n, setN] = useState(80)
  const [prefix, setPrefix] = useState('참가자')
  return (
    <>
      <input value={prefix} onChange={(e) => setPrefix(e.target.value)} className="h-9 w-24 rounded-xl border-2 border-amber-200 px-2" aria-label="이름 앞글자" />
      <input type="number" min={1} max={200} value={n} onChange={(e) => setN(Math.max(1, Math.min(200, Number(e.target.value) || 1)))} className="h-9 w-20 rounded-xl border-2 border-amber-200 px-2" aria-label="인원" />
      <span className="text-amber-800">명</span>
      <Button type="button" variant="sun" size="sm" onClick={() => onMake(Array.from({ length: n }, (_, i) => `${nextNo + i} ${prefix}${nextNo + i} 0000`).join('\n'))}>목록 채우기</Button>
      <span className="text-xs text-amber-700/80">예: 1 참가자1 0000 … (PIN 모두 0000)</span>
    </>
  )
}

// ───────────────────────── 기록·통계 ─────────────────────────
function downloadCsv(filename, rows) {
  const esc = (v) => {
    const s = String(v ?? '')
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n') // 엑셀 한글 깨짐 방지 BOM
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function RecordsTab({ classId, cls, students, missions }) {
  const [view, setView] = useState('daily')
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="font-display text-3xl">기록·통계</h1>
        <div className="grid grid-cols-2 rounded-2xl bg-slate-200/60 p-1">
          {[['daily', '날짜별 소감'], ['stats', '달성 통계']].map(([v, t]) => (
            <button key={v} onClick={() => setView(v)} className={cx('h-10 px-4 rounded-xl font-bold', view === v ? 'bg-white shadow' : 'text-slate-500')}>{t}</button>
          ))}
        </div>
      </div>
      {view === 'daily' ? <DailyLogs classId={classId} cls={cls} /> : <StatsTable classId={classId} cls={cls} students={students} missions={missions} />}
    </div>
  )
}

function DailyLogs({ classId, cls }) {
  const [date, setDate] = useState(ymd())
  const [logs] = useSub((cb, e) => subLogsOn(classId, date, cb, e), [classId, date])
  const [filter, setFilter] = useState('ALL')
  const shown = (logs || []).filter((l) => filter === 'ALL' || l.status === filter)
  const exportCsv = () => downloadCsv(`${cls.name}_${date}_기록.csv`, [
    ['날짜', '시각', '번호', '이름', '미션', '기분', '소감', '상태', '승인자', '경험치'],
    ...[...(logs || [])].reverse().map((l) => [l.date, hm(l.timestamp), l.studentNumber, l.studentName, l.missionTitle, l.emoji, l.comment, STATUS[l.status]?.t, l.approvedBy, l.exp]),
  ])
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-3">
        <input type="date" value={date} max={ymd()} onChange={(e) => e.target.value && setDate(e.target.value)} className={cx(inputCls, '!w-auto')} />
        <p className="font-display text-xl">{prettyDate(date)}</p>
        <div className="flex gap-1">
          {[['ALL', '전체'], ['APPROVED', '완료'], ['PENDING', '대기'], ['REJECTED', '반려']].map(([v, t]) => (
            <button key={v} onClick={() => setFilter(v)} className={cx('rounded-full px-3 py-1 text-sm font-bold', filter === v ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-500')}>{t}</button>
          ))}
        </div>
        <div className="flex-1" />
        <Button variant="secondary" size="sm" onClick={exportCsv} disabled={!logs?.length}><Download size={16} /> CSV</Button>
      </div>
      <div className="mt-4">
        {!logs ? <Spinner /> : shown.length === 0 ? <Empty emoji="🗒️" title="기록이 없어요" /> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((l) => (
              <div key={l.id} className="rounded-2xl bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <p className="font-bold">{l.studentNumber}. {l.studentName}</p>
                  <Badge className={STATUS[l.status]?.c}>{STATUS[l.status]?.t}</Badge>
                </div>
                <p className="text-sm text-slate-500">{l.missionIcon} {l.missionTitle} · {hm(l.timestamp)}</p>
                <p className="mt-2 text-lg">{l.emoji} <span className="font-bold text-slate-700">{l.comment || <span className="text-slate-300 text-sm">(소감 없음)</span>}</span></p>
                {l.approvedBy && l.approvedBy !== '자동 승인' && <p className="mt-1 text-xs text-slate-400">처리: {l.approvedBy}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}

function StatsTable({ classId, cls, students, missions }) {
  const [from, setFrom] = useState(weekStart())
  const [to, setTo] = useState(ymd())
  const [logs, setLogs] = useState(null)
  const load = () => { setLogs(null); listLogsBetween(classId, from, to).then(setLogs).catch(() => setLogs([])) }
  useEffect(load, [classId, from, to]) // eslint-disable-line react-hooks/exhaustive-deps

  const approved = (logs || []).filter((l) => l.status === 'APPROVED')
  // 지난 기록에만 있는 미션도 열로 포함
  const cols = useMemo(() => {
    const map = new Map(missions.map((m) => [m.id, { id: m.id, title: m.title, icon: m.icon }]))
    approved.forEach((l) => !map.has(l.missionId) && map.set(l.missionId, { id: l.missionId, title: l.missionTitle, icon: l.missionIcon }))
    return [...map.values()]
  }, [missions, logs]) // eslint-disable-line react-hooks/exhaustive-deps
  const table = students.map((s) => {
    const mine = approved.filter((l) => l.studentId === s.id)
    return {
      s,
      counts: cols.map((c) => mine.filter((l) => l.missionId === c.id).length),
      total: mine.length,
      exp: mine.reduce((a, l) => a + (l.exp || 0), 0),
      days: new Set(mine.map((l) => l.date)).size,
    }
  })
  const max = Math.max(1, ...table.map((r) => r.total))
  const exportCsv = () => downloadCsv(`${cls.name}_${from}~${to}_통계.csv`, [
    ['번호', '이름', ...cols.map((c) => c.title), '총 완료', '참여 일수', '획득 경험치'],
    ...table.map((r) => [r.s.number, r.s.name, ...r.counts, r.total, r.days, r.exp]),
  ])
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} className={cx(inputCls, '!w-auto')} />
        <span className="text-slate-400">~</span>
        <input type="date" value={to} min={from} max={ymd()} onChange={(e) => e.target.value && setTo(e.target.value)} className={cx(inputCls, '!w-auto')} />
        <Button variant="ghost" size="sm" onClick={load}><RefreshCw size={16} /> 새로고침</Button>
        <div className="flex-1" />
        <Button variant="secondary" size="sm" onClick={exportCsv} disabled={!logs}><Download size={16} /> CSV 다운로드</Button>
      </div>
      {!logs ? <Spinner /> : (
        <div className="mt-4 overflow-x-auto scroll-thin">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500">
                <th className="sticky left-0 bg-white px-2 py-2 text-left">학생</th>
                {cols.map((c) => <th key={c.id} className="px-2 py-2 text-center font-bold whitespace-nowrap" title={c.title}><span className="text-lg">{c.icon}</span><br /><span className="text-[11px]">{c.title.slice(0, 6)}</span></th>)}
                <th className="px-2 py-2 text-center">총 완료</th>
                <th className="px-2 py-2 text-center">참여일</th>
                <th className="px-2 py-2 text-center">경험치</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {table.map((r) => (
                <tr key={r.s.id}>
                  <td className="sticky left-0 bg-white px-2 py-2 font-bold whitespace-nowrap">{r.s.number}. {r.s.name}</td>
                  {r.counts.map((n, i) => (
                    <td key={i} className="px-2 py-2 text-center">
                      <span className={cx('inline-grid h-7 min-w-7 place-items-center rounded-lg font-bold', n ? 'bg-emerald-100 text-emerald-700' : 'text-slate-300')}>{n || '·'}</span>
                    </td>
                  ))}
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-2"><div className="h-2 w-16 rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-400" style={{ width: `${(r.total / max) * 100}%` }} /></div><b>{r.total}</b></div>
                  </td>
                  <td className="px-2 py-2 text-center">{r.days}</td>
                  <td className="px-2 py-2 text-center font-bold text-amber-600">{r.exp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

// ───────────────────────── 선생님 관리 (관리자) ─────────────────────────
const T_STATUS = {
  pending: { t: '승인 대기', c: 'bg-amber-100 text-amber-700', icon: Hourglass },
  approved: { t: '사용 중', c: 'bg-emerald-100 text-emerald-700', icon: Check },
  rejected: { t: '거절·중지', c: 'bg-rose-100 text-rose-700', icon: Ban },
}
function AdminTab({ me }) {
  const toast = useToast()
  const [rows, err] = useSub((cb, e) => subTeacherRequests(cb, e), [])
  const [filter, setFilter] = useState('pending')
  const [confirm, setConfirm] = useState(null)
  if (err) return <main className="mx-auto max-w-6xl px-4 py-6"><Empty emoji="🔒" title="목록을 볼 권한이 없어요" desc="Firestore 보안 규칙이 최신인지, admins 문서가 맞는지 확인해 주세요" /></main>
  if (!rows) return <Spinner />
  const counts = { pending: 0, approved: 0, rejected: 0 }
  rows.forEach((r) => counts[r.status] != null && counts[r.status]++)
  const shown = rows.filter((r) => filter === 'all' || r.status === filter)
  const act = async (r, status) => {
    await setTeacherStatus(r.id, status, me.email)
    toast(status === 'approved' ? `${r.name} 선생님을 승인했어요` : `${r.name} 선생님의 사용을 막았어요`)
    setConfirm(null)
  }
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h1 className="font-display text-3xl">선생님 관리</h1>
          <p className="text-slate-500 text-sm">승인한 선생님만 학급을 만들고 관리할 수 있어요. 사용을 중지하면 그 선생님의 학급 관리도 막혀요(학생·TV 화면은 그대로).</p>
        </div>
        <div className="flex gap-1 rounded-2xl bg-slate-200/60 p-1">
          {[['pending', '승인 대기'], ['approved', '사용 중'], ['rejected', '거절·중지'], ['all', '전체']].map(([v, t]) => (
            <button key={v} onClick={() => setFilter(v)} className={cx('h-10 px-3 rounded-xl font-bold text-sm', filter === v ? 'bg-white shadow' : 'text-slate-500')}>
              {t}{v !== 'all' && counts[v] > 0 && <span className={cx('ml-1 rounded-full px-1.5 text-xs', v === 'pending' ? 'bg-rose-500 text-white' : 'bg-slate-300/70')}>{counts[v]}</span>}
            </button>
          ))}
        </div>
      </div>
      <Card className="overflow-hidden">
        {shown.length === 0 ? <Empty emoji="📭" title={filter === 'pending' ? '새 신청이 없어요' : '해당하는 선생님이 없어요'} /> : (
          <ul className="divide-y divide-slate-100">
            {shown.map((r) => {
              const st = T_STATUS[r.status] || T_STATUS.pending
              return (
                <li key={r.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4">
                  <div className="flex-1 min-w-0">
                    <p className="font-display text-xl">{r.name} <span className="text-base text-slate-500 font-sans">· {r.school}</span></p>
                    <p className="text-sm text-slate-500 truncate">{r.email} <Badge className="bg-slate-100 text-slate-500 ml-1">{r.provider === 'google.com' ? 'Google' : '이메일'}</Badge></p>
                    {r.note && <p className="mt-1 inline-block rounded-xl bg-slate-50 px-3 py-1 text-sm text-slate-600">💬 {r.note}</p>}
                    <p className="text-xs text-slate-400 mt-1">신청 {new Date(r.createdAt).toLocaleString('ko-KR')}{r.decidedAt ? ` · 처리 ${new Date(r.decidedAt).toLocaleDateString('ko-KR')}` : ''}</p>
                  </div>
                  <Badge className={cx(st.c, 'self-start md:self-center text-sm')}><st.icon size={14} /> {st.t}</Badge>
                  <div className="flex gap-2">
                    {r.status !== 'approved' && <Button size="sm" className="h-10 px-4" onClick={() => act(r, 'approved')}><Check size={16} /> 승인</Button>}
                    {r.status === 'pending' && <Button variant="secondary" size="sm" className="h-10" onClick={() => act(r, 'rejected')}>거절</Button>}
                    {r.status === 'approved' && r.id !== me.uid && <Button variant="secondary" size="sm" className="h-10" onClick={() => setConfirm(r)}><Ban size={16} /> 사용 중지</Button>}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      <p className="mt-4 text-xs text-slate-400">계정 자체를 지우려면 Firebase 콘솔 → Authentication → 사용자에서 삭제하세요.</p>
      <Confirm open={!!confirm} title="사용을 중지할까요?" desc={`${confirm?.name} 선생님은 더 이상 학급을 만들거나 관리할 수 없어요. 다시 승인하면 되돌릴 수 있어요.`} okText="사용 중지"
        onClose={() => setConfirm(null)} onOk={() => act(confirm, 'rejected')} />
    </main>
  )
}

// ───────────────────────── 설정 ─────────────────────────
function SettingsTab({ classId, cls }) {
  const toast = useToast()
  const [name, setName] = useState(cls.name)
  const [newDept, setNewDept] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmWipe, setConfirmWipe] = useState(false)
  const depts = cls.departments || []
  const addDept = (e) => {
    e.preventDefault()
    const d = newDept.trim()
    if (!d || depts.includes(d)) return
    updateClass(classId, { departments: [...depts, d] }).then(() => { setNewDept(''); toast(`'${d}' 부서를 추가했어요`) })
  }
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-6 space-y-5">
        <h2 className="font-display text-2xl">학급 정보</h2>
        <Field label="학급 이름">
          <div className="flex gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
            <Button disabled={!name.trim() || name === cls.name} onClick={() => updateClass(classId, { name: name.trim() }).then(() => toast('저장했어요'))}>저장</Button>
          </div>
        </Field>
        <div>
          <p className="text-sm font-bold text-slate-600">학급 코드</p>
          <p className="font-display text-4xl tracking-widest text-emerald-700">{cls.code}</p>
          <p className="text-xs text-slate-400">학급 코드는 바꿀 수 없어요. 교실 TV 주소: <code>#/tv/{cls.code}</code></p>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-bold text-slate-600">우리 반 공동 목표 (교실 TV 메인)</p>
          <ClassThemePicker value={cls.theme} onChange={(t) => updateClass(classId, { theme: t }).then(() => toast(`${CLASS_OBJECTS[t].name}(으)로 바꿨어요`))} />
        </div>
      </Card>
      <Card className="p-6">
        <h2 className="font-display text-2xl">1인 1역 부서</h2>
        <p className="text-sm text-slate-500">승인 필요형 미션의 담당 부서로 쓰여요. 학생 명단에서 부서 권한을 줄 수 있어요.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {depts.map((d) => (
            <span key={d} className="inline-flex items-center gap-1 rounded-full bg-sky-100 pl-3 pr-1 py-1 font-bold text-sky-700">
              {d}
              <button onClick={() => updateClass(classId, { departments: depts.filter((x) => x !== d) })} className="grid h-6 w-6 place-items-center rounded-full hover:bg-sky-200" aria-label={`${d} 삭제`}>×</button>
            </span>
          ))}
        </div>
        <form onSubmit={addDept} className="mt-4 flex gap-2">
          <Input value={newDept} onChange={(e) => setNewDept(e.target.value)} placeholder="예: 급식부, 정보부" maxLength={10} />
          <Button><Plus size={18} /> 추가</Button>
        </form>
      </Card>
      <Card className="p-6 lg:col-span-2 ring-rose-200">
        <h2 className="font-display text-2xl text-rose-600">초기화</h2>
        <div className="mt-3 flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setConfirmReset(true)}>학급 공동 경험치 초기화</Button>
          {isDemoMode && <Button variant="danger" onClick={() => setConfirmWipe(true)}>체험 모드 데이터 모두 지우기</Button>}
        </div>
      </Card>
      <Confirm open={confirmReset} title="학급 경험치를 0으로 만들까요?" desc="학급 공동 오브젝트가 레벨 1로 돌아가요. 학생 개인 성장과 기록은 그대로예요." okText="초기화"
        onClose={() => setConfirmReset(false)} onOk={async () => { await resetClassProgress(classId); setConfirmReset(false); toast('초기화했어요') }} />
      <Confirm open={confirmWipe} title="모든 체험 데이터를 지울까요?" desc="이 브라우저에 저장된 학급·학생·기록이 모두 사라져요." okText="모두 지우기"
        onClose={() => setConfirmWipe(false)} onOk={async () => { db.resetAll(); localStorage.clear(); location.hash = '/'; location.reload() }} />
    </div>
  )
}
