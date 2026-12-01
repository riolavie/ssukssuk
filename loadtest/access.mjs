// 교사 승인 흐름 + 보안 규칙 테스트 (에뮬레이터)
// 실행: firebase emulators:start --only firestore,auth --project demo-ssuk  →  npm run test:access
import { pathToFileURL } from 'node:url'
import path from 'node:path'
const BUNDLE = pathToFileURL(path.resolve('loadtest/.build/api.js')).href
let seq = 0
async function client() {
  globalThis.__SSUK_APP_NAME__ = 'a' + seq++
  const api = await import(BUNDLE + '?a=' + seq)
  delete globalThis.__SSUK_APP_NAME__
  return api
}
const AUTH = 'http://127.0.0.1:9099', FS = 'http://127.0.0.1:8080/v1/projects/demo-ssuk/databases/(default)/documents'
const owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }
const verifyEmail = (uid) => fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:update?key=x`, { method: 'POST', headers: owner, body: JSON.stringify({ localId: uid, emailVerified: true }) })
const makeAdmin = (uid) => fetch(`${FS}/admins/${uid}`, { method: 'PATCH', headers: owner, body: JSON.stringify({ fields: { note: { stringValue: '관리자' } } }) })

let bad = 0
const expect = async (name, fn, shouldPass) => {
  try { await fn(); console.log(shouldPass ? '✅' : '❌', name, shouldPass ? '' : '(막혀야 하는데 통과됨)'); if (!shouldPass) bad++ }
  catch (e) { console.log(shouldPass ? '❌' : '✅', name, shouldPass ? `→ ${e.code || e.message}` : '(차단됨)'); if (shouldPass) bad++ }
}
const ts = Date.now()

// 관리자
const A = await client()
const adminUid = await A.db.signUpEmail(`admin${ts}@test.kr`, 'pw123456')
await makeAdmin(adminUid)
console.log('관리자 권한:', (await A.getTeacherAccess(adminUid)).admin)
await expect('관리자는 신청 없이 학급 만들기 가능', () => A.createClass(adminUid, { name: '관리자 반' }), true)

// 새 교사
const T = await client()
const tUid = await T.db.signUpEmail(`teacher${ts}@test.kr`, 'pw123456')
let tUser = { uid: tUid, email: `teacher${ts}@test.kr`, provider: 'password' }
await expect('메일 인증 전에는 사용 신청 불가', () => T.requestTeacherAccess(tUser, { name: '김교사', school: '햇살초' }), false)
await verifyEmail(tUid); tUser = await T.db.reloadUser()
console.log('메일 인증됨:', tUser.emailVerified)
await expect('메일 인증 후 사용 신청', () => T.requestTeacherAccess(tUser, { name: '김교사', school: '햇살초', note: '연수 참가' }), true)
await expect('대기 중에는 학급 만들기 불가', () => T.createClass(tUid, { name: '대기 반' }), false)
await expect('본인이 스스로 승인하기 불가', () => T.setTeacherStatus(tUid, 'approved', 'me'), false)
await expect('일반 교사는 신청 목록 보기 불가', () => T.db.list('teachers'), false)
await expect('관리자는 신청 목록 보기 가능', async () => { const r = await A.db.list('teachers'); if (!r.some((x) => x.id === tUid)) throw new Error('목록에 없음') }, true)

await expect('관리자가 승인', () => A.setTeacherStatus(tUid, 'approved', 'admin'), true)
let classId
await expect('승인 후 학급 만들기 가능', async () => { classId = await T.createClass(tUid, { name: '김교사 반' }) }, true)
await expect('승인 후 학생 등록 가능', () => T.bulkAddStudents(classId, [{ number: 1, name: '학생1', pin: '0000' }]), true)

// 학생(익명) — 교사 승인과 무관하게 동작해야 함
const S = await client(); await S.db.signInAnon()
const st = (await S.db.list(`classes/${classId}/students`))[0]
const mission = (await S.db.list(`classes/${classId}/missions`)).find((m) => m.type === 'INSTANT')
await expect('익명 학생은 신청 불가', () => S.requestTeacherAccess({ uid: 'x', email: 'x@x' }, { name: 'x', school: 'x' }), false)

await expect('관리자가 사용 중지', () => A.setTeacherStatus(tUid, 'rejected', 'admin'), true)
await expect('중지되면 학급 설정 변경 불가', () => T.updateClass(classId, { name: '바꾸기' }), false)
await expect('중지되면 새 학급 만들기 불가', () => T.createClass(tUid, { name: '또 만들기' }), false)
await expect('중지돼도 학생 미션 인증은 계속 됨', () => S.submitMission(classId, st, mission, { emoji: '😊', comment: '테스트' }), true)
await expect('다른 교사의 학급은 관리자라도 소유자가 아니면 수정 불가', () => A.updateClass(classId, { name: '남의 반' }), false)

console.log(bad ? `\n문제 ${bad}건` : '\n모두 통과 🎉')
process.exit(bad ? 1 : 0)
