// ─────────────────────────────────────────────
// 비즈니스 로직 — 어댑터(Firebase/체험 모드) 위에서 한 번만 작성
// ─────────────────────────────────────────────
import { createFirebaseAdapter } from './backend/firebaseAdapter'
import { createLocalAdapter } from './backend/localAdapter'
import { FIREBASE_CONFIG } from './firebaseConfig'
import { ymd, weekStart, addDays } from './date'
import { COMBO_BONUS, COMBO_RATE, DEFAULT_DEPARTMENTS, SAMPLE_MISSIONS, pickFinal, THEME_LIST, MOOD_EMOJIS } from './config'

// 환경변수(VITE_FIREBASE_*)가 있으면 우선, 없으면 firebaseConfig.js 값 사용
const env = import.meta.env
const fbConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || FIREBASE_CONFIG.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || FIREBASE_CONFIG.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || FIREBASE_CONFIG.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || FIREBASE_CONFIG.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || FIREBASE_CONFIG.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || FIREBASE_CONFIG.appId,
}
// 체험 모드 강제: VITE_DEMO_MODE=1 npm run dev
const forceDemo = env.VITE_DEMO_MODE === '1'

export const db = !forceDemo && fbConfig.apiKey && fbConfig.projectId ? createFirebaseAdapter(fbConfig) : createLocalAdapter()
export const isDemoMode = db.mode === 'local'

const C = (classId) => `classes/${classId}`
const S = (classId, sid) => `classes/${classId}/students${sid ? '/' + sid : ''}`
const M = (classId, mid) => `classes/${classId}/missions${mid ? '/' + mid : ''}`
const L = (classId, lid) => `classes/${classId}/logs${lid ? '/' + lid : ''}`
// 날짜별 참여 기록 — 학급 문서 하나에 쓰기가 몰리지 않도록 분리
const D = (classId, date) => `classes/${classId}/days/${date}`

// ── 학급 코드
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // 헷갈리는 0/O, 1/I 제외
export function normalizeCode(code) {
  return (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}
function randomCode() {
  let s = ''
  for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  return s
}

// ─────────────── 교사 승인 ───────────────
// admins/{uid}      : 관리자 (Firebase 콘솔에서 직접 만듦)
// teachers/{uid}    : 교사 사용 신청 { email, name, school, note, status: pending|approved|rejected }
export async function getTeacherAccess(uid) {
  if (isDemoMode) return { admin: true, status: 'approved' }
  const [admin, profile] = await Promise.all([
    db.get(`admins/${uid}`).catch(() => null),
    db.get(`teachers/${uid}`).catch(() => null),
  ])
  return { admin: !!admin, status: profile?.status || null, profile }
}
export const subTeacherProfile = (uid, cb, err) => db.onDoc(`teachers/${uid}`, cb, err)
export const requestTeacherAccess = (user, { name, school, note }) =>
  db.set(`teachers/${user.uid}`, {
    email: user.email, name: name.trim(), school: school.trim(), note: (note || '').trim(),
    provider: user.provider || '', status: 'pending', createdAt: Date.now(),
  })
export const subTeacherRequests = (cb, err) =>
  db.onQuery('teachers', [], (rows) => cb(rows.sort((a, b) => b.createdAt - a.createdAt)), err)
export const setTeacherStatus = (uid, status, by) => db.update(`teachers/${uid}`, { status, decidedAt: Date.now(), decidedBy: by || '' })
export const addTeacherByAdmin = (uid, data) => db.set(`teachers/${uid}`, data)

// ─────────────── 학급 ───────────────
export async function createClass(ownerUid, { name, code, theme = 'tree' }) {
  let classId = normalizeCode(code)
  if (classId) {
    if (classId.length < 4) throw new Error('학급 코드는 4글자 이상이어야 해요.')
    if (await db.get(C(classId))) throw new Error('이미 사용 중인 학급 코드예요. 다른 코드를 입력해 주세요.')
  } else {
    do { classId = randomCode() } while (await db.get(C(classId)))
  }
  await db.set(C(classId), {
    code: classId,
    name: name || '우리 반',
    ownerUid,
    theme,
    totalExp: 0,
    studentCount: 0,
    departments: DEFAULT_DEPARTMENTS,
    createdAt: Date.now(),
  })
  await db.batchSet(
    SAMPLE_MISSIONS.map((m, i) => ({ path: M(classId, db.newId(M(classId))), data: { ...m, order: i, createdAt: Date.now() + i } })),
  )
  return classId
}

export const getClass = (classId) => db.get(C(normalizeCode(classId)))
export const listMyClasses = (uid) => db.list('classes', [['ownerUid', '==', uid]])
export const updateClass = (classId, data) => db.update(C(classId), data)

export async function resetClassProgress(classId) {
  await db.update(C(classId), { totalExp: 0 })
  await db.set(D(classId, ymd()), { date: ymd(), participants: [], comboTriggered: false })
}

// ─────────────── 구독 (onSnapshot) ───────────────
export const subClass = (classId, cb, err) => db.onDoc(C(classId), cb, err)
export const subStudents = (classId, cb, err) =>
  db.onQuery(S(classId), [], (rows) => cb(rows.sort((a, b) => a.number - b.number)), err)
export const subDay = (classId, date, cb, err) =>
  db.onDoc(D(classId, date), (d) => cb(d || { date, participants: [], comboTriggered: false }), err)
export const subMyLogs = (classId, sid, cb, err) =>
  db.onQuery(L(classId), [['studentId', '==', sid]], (rows) => cb(rows.sort((a, b) => b.timestamp - a.timestamp)), err)
/** 학생 기기용: 실시간 구독 대신 주기적으로 읽어 읽기 횟수를 크게 줄임 (80명 동시 접속 대비) */
export function pollClassStatus(classId, cb, err, ms = 60000) {
  let alive = true
  const run = async () => {
    try {
      const date = ymd()
      const [cls, day] = await Promise.all([db.get(C(classId)), db.get(D(classId, date))])
      if (alive) cb({ cls, day: day || { date, participants: [], comboTriggered: false } })
    } catch (e) { err?.(e) }
  }
  run()
  const t = setInterval(run, ms)
  return () => { alive = false; clearInterval(t) }
}
export const subStudent = (classId, sid, cb, err) => db.onDoc(S(classId, sid), cb, err)
export const subMissions = (classId, cb, err) =>
  db.onQuery(M(classId), [], (rows) => cb(rows.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt - b.createdAt)), err)
export const subLogsSince = (classId, fromDate, cb, err) =>
  db.onQuery(L(classId), [['date', '>=', fromDate]], (rows) => cb(rows.sort((a, b) => b.timestamp - a.timestamp)), err)
export const subLogsOn = (classId, date, cb, err) =>
  db.onQuery(L(classId), [['date', '==', date]], (rows) => cb(rows.sort((a, b) => b.timestamp - a.timestamp)), err)
export const subPendingLogs = (classId, cb, err) =>
  db.onQuery(L(classId), [['status', '==', 'PENDING']], (rows) => cb(rows.sort((a, b) => a.timestamp - b.timestamp)), err)
export const listLogsBetween = async (classId, from, to) =>
  (await db.list(L(classId), [['date', '>=', from], ['date', '<=', to]])).sort((a, b) => a.timestamp - b.timestamp)

// ─────────────── 학생 관리 (교사) ───────────────
async function refreshStudentCount(classId) {
  const rows = await db.list(S(classId))
  await db.update(C(classId), { studentCount: rows.length })
}

const blankStudent = (number, name, pin) => ({
  number: Number(number),
  name: String(name).trim(),
  pin: String(pin || '0000').padStart(4, '0').slice(0, 4),
  authorities: [],
  currentTheme: null,
  currentExp: 0,
  totalEarned: 0,
  collection: [],
  celebrate: null,
  createdAt: Date.now(),
})

export async function addStudent(classId, { number, name, pin }) {
  if (!name?.trim()) throw new Error('이름을 입력해 주세요.')
  if (!/^\d{4}$/.test(String(pin || '0000'))) throw new Error('PIN은 숫자 4자리예요.')
  await db.add(S(classId), blankStudent(number, name, pin))
  await refreshStudentCount(classId)
}

/** "번호 이름 PIN" 또는 CSV(번호,이름,PIN) 여러 줄 → 학생 배열. PIN 생략 시 0000 */
export function parseRoster(text) {
  const rows = []
  const errors = []
  text.split(/\r?\n/).forEach((line, i) => {
    const t = line.trim()
    if (!t) return
    const parts = t.split(/[,\t]|\s+/).map((x) => x.trim()).filter(Boolean)
    if (/^(번호|no)/i.test(parts[0])) return // 헤더 줄
    let [number, name, pin] = parts
    if (!/^\d+$/.test(number || '')) {
      // "이름" 만 적은 경우 자동 번호
      name = parts[0]; pin = parts[1]; number = null
    }
    if (!name) { errors.push(`${i + 1}번째 줄: 이름이 없어요`); return }
    if (pin && !/^\d{4}$/.test(pin)) { errors.push(`${i + 1}번째 줄: PIN은 숫자 4자리여야 해요 (${pin})`); return }
    rows.push({ number: number ? Number(number) : null, name, pin: pin || '0000' })
  })
  let next = 1
  rows.forEach((r) => { if (r.number == null) r.number = next; next = r.number + 1 })
  return { rows, errors }
}

export async function bulkAddStudents(classId, rows) {
  await db.batchSet(rows.map((r) => ({ path: S(classId, db.newId(S(classId))), data: blankStudent(r.number, r.name, r.pin) })))
  await refreshStudentCount(classId)
}

export const updateStudent = (classId, sid, data) => db.update(S(classId, sid), data)
export const resetPin = (classId, sid) => db.update(S(classId, sid), { pin: '0000' })
export async function deleteStudent(classId, sid) {
  await db.remove(S(classId, sid))
  await refreshStudentCount(classId)
}

// ─────────────── 미션 관리 (교사) ───────────────
export const addMission = (classId, data) => db.add(M(classId), { ...data, createdAt: Date.now(), order: Date.now() })
export const updateMission = (classId, mid, data) => db.update(M(classId, mid), data)
export const deleteMission = (classId, mid) => db.remove(M(classId, mid))

// ─────────────── 학생 활동 ───────────────
export const chooseTheme = (classId, sid, themeId) => db.update(S(classId, sid), { currentTheme: themeId })
export const ackCelebrate = (classId, sid) => db.update(S(classId, sid), { celebrate: null })

/** 학생 경험치 반영 + 100% 달성 시 도감 등록 */
function studentGain(student, exp) {
  const cur = (student.currentExp || 0) + exp
  const upd = { currentExp: cur, totalEarned: (student.totalEarned || 0) + exp }
  if (!student.currentTheme) {
    upd.currentExp = Math.min(cur, 99)
  } else if (cur >= 100) {
    const fin = pickFinal(student.currentTheme, student.collection || [])
    upd.collection = [...(student.collection || []), fin.name]
    upd.currentExp = Math.min(cur - 100, 99)
    upd.currentTheme = null
    upd.celebrate = { name: fin.name, emoji: fin.emoji, theme: student.currentTheme, at: Date.now() }
  }
  return upd
}

/**
 * 인증 1건에 필요한 쓰기 묶음 — 학생 경험치·학급 경험치·오늘 참여자를 increment/arrayUnion으로 한 번에.
 * 트랜잭션(읽고→쓰기)을 쓰지 않으므로 80명이 같은 순간에 눌러도 서로 기다리거나 실패하지 않는다.
 */
function gainOps(classId, studentId, exp) {
  const date = ymd()
  return [
    { type: 'update', path: S(classId, studentId), data: { currentExp: db.inc(exp), totalEarned: db.inc(exp) } },
    { type: 'update', path: C(classId), data: { totalExp: db.inc(exp) } },
    { type: 'merge', path: D(classId, date), data: { date, participants: db.union(studentId) } },
  ]
}

/** 경험치가 100을 넘었으면 도감 등록 + 파트너 비우기 (학생 본인 문서만 건드리는 짧은 트랜잭션) */
export async function completeIfFull(classId, sid) {
  return db.transaction(async (tx) => {
    const s = await tx.get(S(classId, sid))
    if (!s || (s.currentExp || 0) < 100 || s.celebrate) return false
    const upd = studentGain({ ...s, totalEarned: 0 }, 0)
    delete upd.totalEarned
    tx.update(S(classId, sid), upd)
    return !!upd.celebrate
  }).catch((e) => { console.warn('complete', e); return false })
}

/** 참여율 80% 돌파 시 하루 한 번 콤보 보너스 — 드물게만 트랜잭션 */
async function maybeCombo(classId) {
  const date = ymd()
  let cls, day
  try {
    ;[cls, day] = await Promise.all([db.get(C(classId)), db.get(D(classId, date))])
  } catch (e) { console.warn('combo check', e); return } // 인증은 이미 저장됨 — 다음 인증 때 다시 확인
  if (!cls || !day || day.comboTriggered) return
  if ((day.participants?.length || 0) / Math.max(1, cls.studentCount || 1) < COMBO_RATE) return
  try {
    await db.transaction(async (tx) => {
      const d = await tx.get(D(classId, date))
      if (!d || d.comboTriggered) return
      tx.update(D(classId, date), { comboTriggered: true, comboAt: Date.now() })
      tx.update(C(classId), { totalExp: db.inc(COMBO_BONUS) })
    })
  } catch (e) { console.warn('combo', e) } // 다른 기기가 먼저 발동한 경우 — 무시
}

export async function submitMission(classId, student, mission, { comment, emoji }) {
  const date = ymd()
  const log = {
    date,
    week: weekStart(),
    studentId: student.id,
    studentName: student.name,
    studentNumber: student.number,
    missionId: mission.id,
    missionTitle: mission.title,
    missionIcon: mission.icon || '⭐',
    approverTag: mission.type === 'APPROVAL' ? mission.approverTag || '' : '',
    exp: Number(mission.exp) || 0,
    comment: (comment || '').trim(),
    emoji: emoji || '',
    timestamp: Date.now(),
  }
  if (mission.type !== 'APPROVAL') {
    const lid = db.newId(L(classId))
    await db.batch([
      { type: 'set', path: L(classId, lid), data: { ...log, status: 'APPROVED', approvedBy: '자동 승인', reviewedAt: Date.now() } },
      ...gainOps(classId, student.id, log.exp),
    ])
    // 아래 두 가지는 실패해도 인증 자체는 이미 저장됨 → 오류로 보여 주지 않음
    try {
      if ((student.currentExp || 0) + log.exp >= 100) await completeIfFull(classId, student.id)
      await maybeCombo(classId)
    } catch (e) { console.warn('after submit', e) }
    return { status: 'APPROVED', id: lid }
  }
  const id = await db.add(L(classId), { ...log, status: 'PENDING', approvedBy: '' })
  return { status: 'PENDING', id }
}

export async function reviewLog(classId, logId, approve, reviewer) {
  const already = new Error('이미 다른 친구가 처리했어요.')
  const log = await db.get(L(classId, logId))
  if (!log) throw new Error('기록을 찾을 수 없어요.')
  if (log.status !== 'PENDING') throw already
  const mark = { type: 'update', path: L(classId, logId), data: { status: approve ? 'APPROVED' : 'REJECTED', approvedBy: reviewer, reviewedAt: Date.now() } }
  try {
    // 보안 규칙이 'PENDING일 때만 상태 변경'을 보장 → 두 명이 동시에 승인해도 한 번만 반영(묶음 전체가 거절됨)
    await db.batch(approve ? [mark, ...gainOps(classId, log.studentId, log.exp)] : [mark])
  } catch (e) {
    const now = await db.get(L(classId, logId)).catch(() => null)
    if (now && now.status !== 'PENDING') throw already
    throw e
  }
  if (approve) await maybeCombo(classId).catch(() => {})
  return approve ? 'APPROVED' : 'REJECTED'
}

// ─────────────── 체험용 데모 학급 ───────────────
const DEMO_NAMES = ['김하늘', '이도윤', '박서연', '최지호', '정하윤', '강민준', '조서아', '윤예준', '장지우', '임시우',
  '한수아', '오주원', '서지안', '신하준', '권아린', '황도현', '안채원', '송이준', '류다은', '전우진', '홍유나', '고건우', '문소율', '양태오']
const DEMO_COMMENTS = ['재밌었다!', '오늘도 해냈다', '꾸준히 할게요', '생각보다 쉬웠어', '친구랑 같이 했어', '뿌듯해요', '내일도 할래!', '새로운 걸 배웠다']

export const DEMO = { code: 'DEMO26', email: 'teacher@demo.kr', pw: 'demo1234' }

export async function setupDemo() {
  if (await db.get(C(DEMO.code))) return DEMO.code
  let uid
  try { uid = await db.signUpEmail(DEMO.email, DEMO.pw) } catch { uid = await db.signInEmail(DEMO.email, DEMO.pw) }
  await createClass(uid, { name: '햇살초 4학년 2반', code: DEMO.code, theme: 'tree' })
  const missions = await db.list(M(DEMO.code))
  const instant = missions.filter((m) => m.type === 'INSTANT' && m.period === 'DAILY')
  const items = []
  const sids = []
  DEMO_NAMES.forEach((name, i) => {
    const sid = db.newId(S(DEMO.code))
    sids.push(sid)
    const th = THEME_LIST[i % 4].id
    const finals = THEME_LIST[i % 4].finals
    items.push({
      path: S(DEMO.code, sid),
      data: {
        ...blankStudent(i + 1, name, '0000'),
        authorities: i === 0 ? ['환경부'] : i === 1 ? ['학습부'] : i === 2 ? ['우유당번'] : [],
        currentTheme: i === 3 ? null : th,
        currentExp: (i * 17) % 95,
        totalEarned: 40 + i * 11,
        collection: i % 3 === 0 ? [finals[0].name] : i % 5 === 0 ? [finals[1].name, finals[2].name] : [],
      },
    })
  })
  // 지난 5일 + 오늘 일부 기록
  const today = ymd()
  const participantsToday = []
  for (let d = 5; d >= 0; d--) {
    const date = addDays(today, -d)
    DEMO_NAMES.forEach((name, i) => {
      if ((i + d) % 3 === 0 || (d > 0 && i % 2 === 0)) {
        if (d === 0 && i > 14) return
        const m = instant[(i + d) % instant.length]
        const mood = MOOD_EMOJIS[(i + d) % MOOD_EMOJIS.length].emoji
        if (d === 0) participantsToday.push(sids[i])
        const [y, mo, da] = date.split('-').map(Number)
        items.push({
          path: L(DEMO.code, db.newId(L(DEMO.code))),
          data: {
            date, week: weekStart(new Date(y, mo - 1, da)), studentId: sids[i], studentName: name, studentNumber: i + 1,
            missionId: m.id, missionTitle: m.title, missionIcon: m.icon, approverTag: '', exp: m.exp,
            comment: DEMO_COMMENTS[(i + d) % DEMO_COMMENTS.length], emoji: mood, status: 'APPROVED', approvedBy: '자동 승인',
            timestamp: new Date(y, mo - 1, da, 8, 40 + i).getTime(),
          },
        })
      }
    })
  }
  // 승인 대기 2건
  const appr = missions.find((m) => m.approverTag === '환경부')
  ;[5, 9].forEach((i) => items.push({
    path: L(DEMO.code, db.newId(L(DEMO.code))),
    data: {
      date: today, week: weekStart(), studentId: sids[i], studentName: DEMO_NAMES[i], studentNumber: i + 1,
      missionId: appr.id, missionTitle: appr.title, missionIcon: appr.icon, approverTag: appr.approverTag, exp: appr.exp,
      comment: '', emoji: '😊', status: 'PENDING', approvedBy: '', timestamp: Date.now() - 60000 * i,
    },
  }))
  const milk = missions.find((m) => m.approverTag === '우유당번')
  items.push({
    path: L(DEMO.code, db.newId(L(DEMO.code))),
    data: {
      date: today, week: weekStart(), studentId: sids[7], studentName: DEMO_NAMES[7], studentNumber: 8,
      missionId: milk.id, missionTitle: milk.title, missionIcon: milk.icon, approverTag: milk.approverTag, exp: milk.exp,
      comment: '', emoji: '🔥', status: 'PENDING', approvedBy: '', timestamp: Date.now() - 120000,
    },
  })
  await db.batchSet(items)
  await db.update(C(DEMO.code), {
    studentCount: DEMO_NAMES.length,
    totalExp: 760,
  })
  await db.set(D(DEMO.code, today), { date: today, participants: participantsToday, comboTriggered: false })
  return DEMO.code
}
