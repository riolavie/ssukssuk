import { useRoute } from './lib/hooks'
import { ToastProvider } from './components/ui'
import Landing from './pages/Landing'
import StudentApp from './pages/StudentApp'
import TeacherApp from './pages/TeacherApp'
import Display, { DisplayEntry } from './pages/Display'

export default function App() {
  const route = useRoute()
  const [, section, param] = route.split('/')

  let page
  if (section === 'join' && param) {
    // QR로 들어오면 학급 코드를 저장하고 학생 화면으로
    try { localStorage.setItem('ssuk:classCode', JSON.stringify(decodeURIComponent(param).toUpperCase())) } catch { /* 무시 */ }
    window.location.replace('#/student')
    return null
  }
  if (section === 'student') page = <StudentApp />
  else if (section === 'teacher') page = <TeacherApp />
  else if (section === 'tv') page = param ? <Display classId={decodeURIComponent(param).toUpperCase()} /> : <DisplayEntry />
  else page = <Landing />

  return <ToastProvider>{page}</ToastProvider>
}
