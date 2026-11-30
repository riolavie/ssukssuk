import { useState } from 'react'
import { Backpack, GraduationCap, Tv, Sparkles, ChevronRight } from 'lucide-react'
import { APP_NAME } from '../lib/config'
import { isDemoMode, setupDemo, DEMO } from '../lib/api'
import { navigate } from '../lib/hooks'
import { Button, Card, useToast } from '../components/ui'

export default function Landing() {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [demoReady, setDemoReady] = useState(false)

  const makeDemo = async () => {
    setBusy(true)
    try {
      await setupDemo()
      localStorage.setItem('ssuk:classCode', JSON.stringify(DEMO.code))
      setDemoReady(true)
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const roles = [
    { to: '/student', icon: Backpack, emoji: '🎒', title: '학생', desc: '미션하고 내 파트너 키우기', color: 'bg-emerald-500', ring: 'hover:ring-emerald-300' },
    { to: '/teacher', icon: GraduationCap, emoji: '🧑‍🏫', title: '선생님', desc: '학급 만들기 · 미션 · 명단 관리', color: 'bg-sky-500', ring: 'hover:ring-sky-300' },
    { to: '/tv', icon: Tv, emoji: '📺', title: '교실 TV', desc: '우리 반 성장 숲 함께 보기', color: 'bg-violet-500', ring: 'hover:ring-violet-300' },
  ]

  return (
    <div className="min-h-full dotted-bg">
      <div className="mx-auto max-w-4xl px-5 py-10 sm:py-16">
        <header className="text-center">
          <div className="inline-flex items-end gap-1 text-6xl sm:text-7xl">
            <span className="animate-sway origin-bottom inline-block">🌱</span>
            <span className="animate-sway origin-bottom inline-block" style={{ animationDelay: '.6s' }}>🌿</span>
            <span className="animate-sway origin-bottom inline-block" style={{ animationDelay: '1.2s' }}>🌳</span>
          </div>
          <h1 className="mt-3 font-display text-5xl sm:text-6xl text-emerald-700">{APP_NAME}</h1>
          <p className="mt-3 text-lg text-slate-600">
            작은 미션 하나하나가 모여 <b className="text-emerald-700">우리 반 숲</b>이 자라요!
          </p>
        </header>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {roles.map((r) => (
            <button
              key={r.to}
              onClick={() => navigate(r.to)}
              className={`group text-left rounded-[2rem] bg-white p-6 shadow-sm ring-4 ring-transparent transition hover:-translate-y-1 hover:shadow-lg ${r.ring}`}
            >
              <div className={`grid h-16 w-16 place-items-center rounded-2xl ${r.color} text-white shadow-md`}>
                <r.icon size={34} />
              </div>
              <p className="mt-4 font-display text-3xl text-slate-800">{r.title}</p>
              <p className="mt-1 text-slate-500">{r.desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 font-bold text-slate-400 group-hover:text-slate-700">
                시작하기 <ChevronRight size={18} />
              </span>
            </button>
          ))}
        </div>

        {isDemoMode && (
          <Card className="mt-8 p-6 bg-amber-50 ring-amber-200">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="text-5xl">🧪</div>
              <div className="flex-1">
                <p className="font-display text-xl text-amber-900">지금은 체험 모드예요</p>
                <p className="text-amber-800/80 text-sm mt-1">
                  Firebase 설정 없이 이 브라우저에 저장돼요. 같은 컴퓨터의 다른 탭(예: 교실 TV 화면)과 실시간으로 연결돼요.
                  여러 기기에서 쓰려면 README의 Firebase 연결 방법을 따라 주세요.
                </p>
              </div>
              {!demoReady && (
                <Button variant="sun" onClick={makeDemo} loading={busy} className="shrink-0">
                  <Sparkles size={18} /> 예시 학급 만들기
                </Button>
              )}
            </div>
            {demoReady && (
              <div className="mt-5 grid gap-3 sm:grid-cols-3 animate-slide-up">
                <DemoTip title="학생으로 들어가기" lines={[`학급 코드: ${DEMO.code}`, '아무 학생 · PIN 0000', '1~3번은 부장 학생!']} onClick={() => navigate('/student')} />
                <DemoTip title="선생님으로 들어가기" lines={[DEMO.email, `비밀번호: ${DEMO.pw}`]} onClick={() => navigate('/teacher')} />
                <DemoTip title="교실 TV 열기" lines={['새 탭에서 열고', '학생 화면과 나란히 보세요']} onClick={() => window.open(`#/tv/${DEMO.code}`, '_blank')} />
              </div>
            )}
          </Card>
        )}

        <p className="mt-10 text-center text-sm text-slate-400">초등 학급경영을 위한 미션 인증 · 학급 자치 도구</p>
      </div>
    </div>
  )
}

function DemoTip({ title, lines, onClick }) {
  return (
    <button onClick={onClick} className="text-left rounded-2xl bg-white p-4 ring-2 ring-amber-200 hover:ring-amber-400 transition">
      <p className="font-bold text-amber-900">{title} →</p>
      {lines.map((l) => <p key={l} className="text-sm text-slate-600 mt-0.5">{l}</p>)}
    </button>
  )
}
