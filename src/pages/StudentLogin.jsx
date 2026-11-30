import { useEffect, useState } from 'react'
import { ArrowLeft, Delete, KeyRound, Home } from 'lucide-react'
import { getClass, normalizeCode, subStudents } from '../lib/api'
import { useSub, navigate } from '../lib/hooks'
import { Button, Card, Spinner, cx, Empty } from '../components/ui'
import { THEMES, stageIndex } from '../lib/config'

export default function StudentLogin({ classCode, setClassCode, onLogin }) {
  const [step, setStep] = useState(classCode ? 'pick' : 'code')
  const [cls, setCls] = useState(null)
  const [picked, setPicked] = useState(null)

  useEffect(() => {
    if (!classCode) return
    getClass(classCode).then((c) => {
      if (c) setCls(c)
      else { setClassCode(null); setStep('code') }
    }).catch(() => setStep('code'))
  }, [classCode, setClassCode])

  return (
    <div className="min-h-full dotted-bg">
      <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
        {step === 'code' && (
          <CodeStep
            onDone={(c) => { setClassCode(c.code); setCls(c); setStep('pick') }}
          />
        )}
        {step === 'pick' && (
          <PickStep
            cls={cls}
            classCode={classCode}
            onChangeCode={() => { setClassCode(null); setCls(null); setStep('code') }}
            onPick={(s) => { setPicked(s); setStep('pin') }}
          />
        )}
        {step === 'pin' && picked && (
          <PinStep student={picked} onBack={() => setStep('pick')} onSuccess={() => onLogin(picked)} />
        )}
      </div>
    </div>
  )
}

function CodeStep({ onDone }) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const c = normalizeCode(code)
    if (!c) return setErr('학급 코드를 입력해 주세요')
    setBusy(true); setErr('')
    try {
      const found = await getClass(c)
      if (!found) setErr('그런 학급 코드가 없어요. 선생님께 다시 물어보세요!')
      else onDone(found)
    } catch (e2) {
      setErr('연결에 문제가 있어요. 잠시 후 다시 해 보세요.')
      console.error(e2)
    } finally { setBusy(false) }
  }
  return (
    <div className="pt-6">
      <button onClick={() => navigate('/')} className="mb-6 inline-flex items-center gap-1 text-slate-500 font-bold"><Home size={18} /> 처음으로</button>
      <Card className="p-8 text-center">
        <div className="text-6xl">🏫</div>
        <h1 className="mt-3 font-display text-3xl text-slate-800">우리 반 코드를 입력해요</h1>
        <p className="mt-1 text-slate-500">칠판이나 TV에 적힌 코드를 보고 입력하세요</p>
        <form onSubmit={submit} className="mt-6">
          <input
            value={code}
            onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr('') }}
            placeholder="예: SUN4B2"
            autoFocus
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={12}
            className={cx(
              'w-full h-20 rounded-3xl border-4 bg-lime-50 text-center font-display text-4xl tracking-[0.25em] outline-none transition',
              err ? 'border-rose-300 animate-shake' : 'border-emerald-200 focus:border-emerald-400',
            )}
          />
          {err && <p className="mt-3 font-bold text-rose-500">{err}</p>}
          <Button size="lg" className="mt-6 w-full" loading={busy}>들어가기</Button>
        </form>
      </Card>
    </div>
  )
}

function PickStep({ cls, classCode, onPick, onChangeCode }) {
  const [students] = useSub((cb, err) => subStudents(classCode, cb, err), [classCode])
  const [q, setQ] = useState('')
  const shown = (students || []).filter((s) => !q.trim() || s.name.includes(q.trim()) || String(s.number) === q.trim())
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-emerald-600">{classCode}</p>
          <h1 className="font-display text-3xl text-slate-800">{cls?.name || '우리 반'}</h1>
        </div>
        <Button variant="secondary" size="sm" onClick={onChangeCode}>학급 코드 바꾸기</Button>
      </div>
      <p className="mt-4 mb-3 font-display text-xl text-slate-600">👇 내 번호와 이름을 눌러 주세요</p>
      {students?.length > 20 && (
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="🔍 이름이나 번호로 찾기"
          className="mb-4 w-full h-14 rounded-2xl border-2 border-emerald-200 bg-white px-4 text-lg outline-none focus:border-emerald-400"
        />
      )}
      {!students ? <Spinner /> : students.length === 0 ? (
        <Empty emoji="📝" title="아직 학생 명단이 없어요" desc="선생님이 명단을 등록하면 여기에 나타나요" />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {shown.length === 0 && <p className="col-span-full py-6 text-center text-slate-400">'{q}'(을)를 찾을 수 없어요</p>}
          {shown.map((s) => {
            const t = THEMES[s.currentTheme]
            return (
              <button
                key={s.id}
                onClick={() => onPick(s)}
                className="flex items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-sm ring-2 ring-transparent transition hover:ring-emerald-300 active:scale-95"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-emerald-100 font-display text-xl text-emerald-700">{s.number}</span>
                <span className="min-w-0">
                  <span className="block truncate font-display text-xl text-slate-800">{s.name}</span>
                  <span className="text-lg leading-none">{t ? t.stages[stageIndex(s.currentExp)].emoji : '🌟'}</span>
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function PinStep({ student, onBack, onSuccess }) {
  const [pin, setPin] = useState('')
  const [err, setErr] = useState(false)
  const [tries, setTries] = useState(0)

  useEffect(() => {
    if (pin.length !== 4) return
    if (pin === String(student.pin)) {
      onSuccess()
    } else {
      setErr(true); setTries((t) => t + 1)
      try { navigator.vibrate?.([60, 40, 60]) } catch { /* 무시 */ }
      setTimeout(() => { setPin(''); setErr(false) }, 600)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin])

  useEffect(() => {
    const onKey = (e) => {
      if (/^\d$/.test(e.key)) setPin((p) => (p.length < 4 ? p + e.key : p))
      if (e.key === 'Backspace') setPin((p) => p.slice(0, -1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const press = (d) => setPin((p) => (p.length < 4 ? p + d : p))
  return (
    <div className="mx-auto max-w-sm">
      <button onClick={onBack} className="mb-4 inline-flex items-center gap-1 font-bold text-slate-500"><ArrowLeft size={20} /> 다시 고르기</button>
      <Card className="p-6 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-100 text-emerald-700"><KeyRound size={32} /></div>
        <h1 className="mt-3 font-display text-3xl">{student.number}번 {student.name}</h1>
        <p className="text-slate-500">비밀번호 4자리를 눌러 주세요</p>
        <div className={cx('my-6 flex justify-center gap-4', err && 'animate-shake')}>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={cx('h-6 w-6 rounded-full transition', err ? 'bg-rose-400' : i < pin.length ? 'bg-emerald-500 scale-110' : 'bg-slate-200')} />
          ))}
        </div>
        <p className="h-6 text-sm font-bold text-rose-500">
          {err ? '비밀번호가 달라요!' : tries >= 3 ? '기억이 안 나면 선생님께 말씀드려요 🙋' : ''}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <Key key={d} onClick={() => press(d)}>{d}</Key>)}
          <span />
          <Key onClick={() => press('0')}>0</Key>
          <Key onClick={() => setPin((p) => p.slice(0, -1))} label="지우기"><Delete size={28} /></Key>
        </div>
      </Card>
    </div>
  )
}

function Key({ children, onClick, label }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="h-16 rounded-2xl bg-slate-50 font-display text-3xl text-slate-700 shadow-[0_4px_0_#e2e8f0] ring-1 ring-slate-200 active:translate-y-1 active:shadow-none grid place-items-center"
    >
      {children}
    </button>
  )
}
