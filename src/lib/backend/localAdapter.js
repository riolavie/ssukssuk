// 체험 모드 어댑터 — Firebase 없이 브라우저(localStorage)에 저장하고
// BroadcastChannel/storage 이벤트로 같은 컴퓨터의 다른 탭(교실 TV 등)과 실시간 동기화한다.

const KEY = 'ssuk:local-db:v1'
const AUTH_KEY = 'ssuk:local-auth:v1'
const ACCOUNTS_KEY = 'ssuk:local-accounts:v1'

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} }
}

export function createLocalAdapter() {
  let docs = load() // { 'classes/ABC': {...}, 'classes/ABC/students/x': {...} }
  const listeners = new Set()
  const authListeners = new Set()
  let channel = null
  try { channel = new BroadcastChannel('ssuk-local') } catch { /* 미지원 브라우저 */ }

  const notify = () => listeners.forEach((l) => l.run())
  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(docs)) } catch { /* 용량 초과 등 */ }
    channel?.postMessage('changed')
    notify()
  }
  const reload = () => { docs = load(); notify() }
  channel && (channel.onmessage = reload)
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) reload()
    if (e.key === AUTH_KEY) authListeners.forEach((cb) => cb(getUser()))
  })

  const idOf = (path) => path.split('/').pop()
  const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)))
  const getObj = (path) => (docs[path] ? { id: idOf(path), ...clone(docs[path]) } : null)
  const match = (data, [f, op, v]) => {
    const x = data[f]
    switch (op) {
      case '==': return x === v
      case '!=': return x !== v
      case '>=': return x >= v
      case '<=': return x <= v
      case '>': return x > v
      case '<': return x < v
      case 'in': return v.includes(x)
      case 'array-contains': return Array.isArray(x) && x.includes(v)
      default: return true
    }
  }
  const listQ = (path, wheres = []) => {
    const depth = path.split('/').length + 1
    return Object.keys(docs)
      .filter((p) => p.startsWith(path + '/') && p.split('/').length === depth)
      .filter((p) => wheres.every((w) => match(docs[p], w)))
      .map(getObj)
  }
  // increment / arrayUnion 흉내
  const applyOps = (prev = {}, data) => {
    const out = { ...prev }
    for (const [k, v] of Object.entries(data)) {
      if (v && v.__op === 'inc') out[k] = (prev[k] || 0) + v.n
      else if (v && v.__op === 'union') out[k] = [...new Set([...(prev[k] || []), ...v.items])]
      else out[k] = clone(v)
    }
    return out
  }
  const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  const delay = (v) => new Promise((r) => setTimeout(() => r(v), 30))

  // ── 가짜 인증
  const getUser = () => { try { return JSON.parse(localStorage.getItem(AUTH_KEY)) } catch { return null } }
  const setUser = (u) => {
    if (u) localStorage.setItem(AUTH_KEY, JSON.stringify(u)); else localStorage.removeItem(AUTH_KEY)
    authListeners.forEach((cb) => cb(u))
  }
  const accounts = () => { try { return JSON.parse(localStorage.getItem(ACCOUNTS_KEY)) || {} } catch { return {} } }

  const subscribe = (compute, cb) => {
    let last
    const l = {
      run: () => {
        const v = compute()
        const s = JSON.stringify(v)
        if (s !== last) { last = s; cb(v) }
      },
    }
    listeners.add(l)
    setTimeout(l.run, 0)
    return () => listeners.delete(l)
  }

  return {
    mode: 'local',
    onAuth: (cb) => {
      authListeners.add(cb)
      setTimeout(() => cb(getUser()), 0)
      return () => authListeners.delete(cb)
    },
    signInAnon: async () => 'anon',
    signInEmail: async (email, pw) => {
      const a = accounts()[email.toLowerCase()]
      if (!a || a.pw !== pw) { const e = new Error('auth/invalid-credential'); e.code = 'auth/invalid-credential'; throw e }
      setUser({ uid: a.uid, email, anonymous: false, emailVerified: true, provider: 'password' })
      return a.uid
    },
    signUpEmail: async (email, pw) => {
      const all = accounts()
      const k = email.toLowerCase()
      if (all[k]) { const e = new Error('auth/email-already-in-use'); e.code = 'auth/email-already-in-use'; throw e }
      if (pw.length < 6) { const e = new Error('auth/weak-password'); e.code = 'auth/weak-password'; throw e }
      all[k] = { uid: 't_' + genId(), pw }
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(all))
      setUser({ uid: all[k].uid, email, anonymous: false, emailVerified: true, provider: 'password' })
      return all[k].uid
    },
    sendVerification: async () => {},
    resetPassword: async () => {},
    reloadUser: async () => getUser(),
    signInGoogle: async () => {
      const e = new Error('체험 모드에서는 구글 로그인을 쓸 수 없어요. 이메일로 가입해 주세요.')
      e.code = 'local/no-google'
      throw e
    },
    signOut: async () => setUser(null),
    currentUid: () => getUser()?.uid || null,

    get: async (path) => delay(getObj(path)),
    list: async (path, wheres) => delay(listQ(path, wheres)),
    set: async (path, data) => { docs[path] = clone(data); persist() },
    update: async (path, data) => {
      if (!docs[path]) throw new Error('문서를 찾을 수 없어요: ' + path)
      docs[path] = applyOps(docs[path], data); persist()
    },
    merge: async (path, data) => { docs[path] = applyOps(docs[path] || {}, data); persist() },
    inc: (n) => ({ __op: 'inc', n }),
    union: (...items) => ({ __op: 'union', items }),
    remove: async (path) => { delete docs[path]; persist() },
    add: async (path, data) => { const id = genId(); docs[`${path}/${id}`] = clone(data); persist(); return id },
    batchSet: async (items) => {
      items.forEach(({ path, data, del }) => (del ? delete docs[path] : (docs[path] = clone(data))))
      persist()
    },
    batch: async (ops) => {
      docs = load()
      for (const { type, path, data } of ops) {
        if (type === 'update' && !docs[path]) throw new Error('문서를 찾을 수 없어요: ' + path)
        docs[path] = type === 'set' ? clone(data) : applyOps(docs[path] || {}, data)
      }
      persist()
    },
    newId: () => genId(),
    transaction: async (fn) => {
      docs = load() // 다른 탭의 최신 상태 반영
      const writes = []
      const result = await fn({
        get: async (path) => getObj(path),
        set: (path, data) => writes.push(() => (docs[path] = clone(data))),
        update: (path, data) => writes.push(() => (docs[path] = applyOps(docs[path], data))),
      })
      writes.forEach((w) => w())
      persist()
      return result
    },
    onDoc: (path, cb) => subscribe(() => getObj(path), cb),
    onQuery: (path, wheres, cb) => subscribe(() => listQ(path, wheres), cb),

    // 체험 모드 전용: 데이터 초기화
    resetAll: () => { docs = {}; persist() },
  }
}
