import { useEffect, useState, useSyncExternalStore, useCallback } from 'react'
import { db } from './api'

/** 구독 함수(subXxx)를 React 상태로 연결 */
export function useSub(subscribe, deps) {
  const [state, setState] = useState({ data: undefined, error: null })
  useEffect(() => {
    if (!subscribe) { setState({ data: undefined, error: null }); return }
    setState((s) => ({ ...s, data: undefined }))
    const unsub = subscribe(
      (data) => setState({ data, error: null }),
      (error) => { console.error(error); setState({ data: null, error }) },
    )
    return () => unsub && unsub()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return [state.data, state.error]
}

export function useAuth() {
  const [user, setUser] = useState(undefined)
  useEffect(() => db.onAuth(setUser), [])
  return user
}

// ── 해시 라우터
const getHash = () => window.location.hash.replace(/^#/, '') || '/'
const subHash = (cb) => { window.addEventListener('hashchange', cb); return () => window.removeEventListener('hashchange', cb) }
export function useRoute() {
  return useSyncExternalStore(subHash, getHash)
}
export function navigate(path) {
  window.location.hash = path
}

// ── 로컬 저장(학급 코드, 학생 세션)
export function useLocal(key, initial) {
  const [v, setV] = useState(() => {
    try { const raw = localStorage.getItem(key); return raw == null ? initial : JSON.parse(raw) } catch { return initial }
  })
  const set = useCallback((nv) => {
    setV(nv)
    try { nv == null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(nv)) } catch { /* 무시 */ }
  }, [key])
  return [v, set]
}

export function useNow(ms = 30000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return now
}
