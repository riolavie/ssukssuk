// 80명 동시 접속 부하 테스트 (Firestore/Auth 에뮬레이터 + 보안 규칙 적용)
// 실행: firebase emulators:start --only firestore,auth --project demo-ssuk
//       npm run loadtest
import { pathToFileURL } from 'node:url'
import path from 'node:path'

const N = Number(process.env.N || 80)
const BUNDLE = pathToFileURL(path.resolve('loadtest/.build/api.js')).href
let seq = 0
async function client() {
  globalThis.__SSUK_APP_NAME__ = 'c' + seq++
  const api = await import(BUNDLE + '?i=' + seq) // 클라이언트마다 별도 인스턴스(별도 연결·로그인)
  delete globalThis.__SSUK_APP_NAME__
  return api
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const t0 = () => performance.now()
const stats = (arr) => {
  const s = [...arr].sort((a, b) => a - b)
  const q = (p) => Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))])
  return `p50 ${q(0.5)}ms · p95 ${q(0.95)}ms · max ${q(1)}ms`
}

// ── 1. 교사: 학급 생성 + 80명 등록
const teacher = await client()
const uid = await teacher.db.signUpEmail(`t${Date.now()}@test.kr`, 'pw123456')
// 승인 제도: 테스트 교사를 관리자로 지정 (에뮬레이터 관리자 권한)
await fetch(`http://127.0.0.1:8080/v1/projects/demo-ssuk/databases/(default)/documents/admins/${uid}`, {
  method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
  body: JSON.stringify({ fields: { note: { stringValue: 'loadtest' } } }),
})
console.log('교사 로그인 완료')
const classId = await teacher.createClass(uid, { name: '부하 테스트 반' })
console.log('학급 생성 완료')
await teacher.bulkAddStudents(classId, Array.from({ length: N }, (_, i) => ({ number: i + 1, name: `참가자${i + 1}`, pin: '0000' })))
await teacher.updateMission
const missions = await teacher.db.list(`classes/${classId}/missions`)
const instant = missions.filter((m) => m.type === 'INSTANT' && m.period === 'DAILY')
const approval = missions.find((m) => m.approverTag === '환경부')
let students = (await teacher.db.list(`classes/${classId}/students`)).sort((a, b) => a.number - b.number)
// 1~3번에게 환경부 권한
for (const s of students.slice(0, 3)) await teacher.updateStudent(classId, s.id, { authorities: ['환경부'] })
console.log(`학급 ${classId} · 학생 ${students.length}명 · 즉시형 미션 ${instant.length}개`)

// ── 2. 교실 TV 클라이언트 (실시간 구독)
const tv = await client()
console.log('TV 클라이언트 생성')
await tv.db.signInAnon()
console.log('TV 로그인')
const tvState = { toasts: 0, cls: null, day: null }
const today = new Date().toISOString().slice(0, 10)
tv.subClass(classId, (c) => (tvState.cls = c))
tv.subDay(classId, new Intl.DateTimeFormat('sv-SE').format(new Date()), (d) => (tvState.day = d))
let tvLogs = 0
tv.subLogsSince(classId, new Intl.DateTimeFormat('sv-SE').format(new Date()), (rows) => (tvLogs = rows.filter((r) => r.status === 'APPROVED').length))

// ── 3. 학생 80명 접속 (학생 화면과 같은 구독)
const t = t0()
const clients = []
for (const s of students) clients.push(await join(s))
async function join(s) {
  const c = await client()
  await c.db.signInAnon()
  let me = null
  c.subStudent(classId, s.id, (d) => (me = d))
  c.subMissions(classId, () => {})
  c.subMyLogs(classId, s.id, () => {})
  c.pollClassStatus(classId, () => {})
  await c.chooseTheme(classId, s.id, ['plant', 'egg', 'space', 'build'][s.number % 4])
  return { c, s, get me() { return me } }
}
console.log(`${N}명 접속·구독 완료: ${Math.round(t0() - t)}ms`)
await sleep(1500)

// ── 4. 동시 인증 웨이브
async function wave(label, mission) {
  const lat = []; let fail = 0; const errs = new Set()
  const start = t0()
  await Promise.all(clients.map(async ({ c, s }) => {
    const a = t0()
    try { await c.submitMission(classId, { ...s, id: s.id }, mission, { emoji: '😊', comment: '부하테스트' }); lat.push(t0() - a) }
    catch (e) { fail++; errs.add(e.code || e.message) }
  }))
  console.log(`${label}: 성공 ${lat.length}/${clients.length}, 실패 ${fail} ${[...errs].join(',')} · ${stats(lat)} · 전체 ${Math.round(t0() - start)}ms`)
  return fail
}
let fails = 0
fails += await wave(`웨이브1 (${N}명 동시, 즉시형)`, instant[0])
fails += await wave(`웨이브2 (${N}명 동시, 즉시형)`, instant[1])

// ── 5. 승인형: 80명 제출 → 부장 3명이 동시에 나눠 승인
fails += await wave(`웨이브3 (${N}명 동시, 승인 요청)`, approval)
const approvers = clients.slice(0, 3)
const pending = (await teacher.db.list(`classes/${classId}/logs`, [['status', '==', 'PENDING']]))
let ok = 0, conflict = 0, other = 0
const ta = t0()
// 일부러 부장 3명이 같은 목록을 동시에 처리 → 중복 승인 방지 확인
await Promise.all(approvers.map(async ({ c, s }) => {
  for (const l of pending) {
    if (l.studentId === s.id) continue
    try { await c.reviewLog(classId, l.id, true, s.name); ok++ }
    catch (e) { if (/이미/.test(e.message)) conflict++; else { other++; console.log(e.message) } }
  }
}))
console.log(`승인: ${ok}건 승인, 중복 시도 차단 ${conflict}건, 오류 ${other}건 · ${Math.round(t0() - ta)}ms`)

// ── 6. 결과 검증
await sleep(3000)
students = await teacher.db.list(`classes/${classId}/students`)
const cls = await teacher.getClass(classId)
const day = await teacher.db.get(`classes/${classId}/days/${new Intl.DateTimeFormat('sv-SE').format(new Date())}`)
const logs = await teacher.db.list(`classes/${classId}/logs`)
const approved = logs.filter((l) => l.status === 'APPROVED')
const expSum = approved.reduce((a, l) => a + l.exp, 0)
const earned = students.reduce((a, s) => a + (s.totalEarned || 0), 0)
const COMBO_BONUS = 50
const checks = [
  ['기록 수', approved.length, N * 3 - 3 /* 부장 셋은 서로의 것만 못 했을 수도 */],
  ['학생 경험치 합 = 승인 기록 합', earned, expSum],
  ['학급 경험치 = 기록 합 + 콤보 보너스 1번', cls.totalExp, expSum + COMBO_BONUS],
  ['오늘 참여자', day.participants.length, N],
  ['콤보 발동', day.comboTriggered, true],
  ['TV 실시간: 학급 경험치', tvState.cls?.totalExp, cls.totalExp],
  ['TV 실시간: 승인 기록', tvLogs, approved.length],
]
let bad = 0
for (const [name, got, want] of checks) {
  const pass = name === '기록 수' ? got >= want : got === want
  if (!pass) bad++
  console.log(`${pass ? '✅' : '❌'} ${name}: ${got}${pass ? '' : ` (기대값 ${want})`}`)
}
console.log(bad || fails ? `\n문제 ${bad + fails}건` : '\n모두 통과 🎉')
process.exit(bad || fails ? 1 : 0)
