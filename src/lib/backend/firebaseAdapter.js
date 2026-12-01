// Firestore / Firebase Auth 어댑터
import { initializeApp } from 'firebase/app'
import {
  getAuth, onAuthStateChanged, signInAnonymously, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut, GoogleAuthProvider, signInWithPopup, connectAuthEmulator,
  sendEmailVerification, sendPasswordResetEmail,
} from 'firebase/auth'
import {
  getFirestore, doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc,
  onSnapshot, query, where, runTransaction, writeBatch, increment, arrayUnion,
  connectFirestoreEmulator,
} from 'firebase/firestore'

export function createFirebaseAdapter(config) {
  // 부하 테스트에서 한 프로세스에 여러 클라이언트를 띄울 때만 앱 이름을 다르게 줌
  const app = initializeApp(config, globalThis.__SSUK_APP_NAME__ || undefined)
  const auth = getAuth(app)
  auth.languageCode = 'ko' // 인증·비밀번호 재설정 메일을 한국어로
  const db = getFirestore(app)
  // 부하 테스트용: VITE_FIRESTORE_EMULATOR=localhost:8080
  const emu = import.meta.env.VITE_FIRESTORE_EMULATOR
  if (emu) { const [h, port] = emu.split(':'); connectFirestoreEmulator(db, h, Number(port)) }
  const authEmu = import.meta.env.VITE_AUTH_EMULATOR
  if (authEmu) connectAuthEmulator(auth, `http://${authEmu}`, { disableWarnings: true })

  const userInfo = (u) => ({
    uid: u.uid, email: u.email, anonymous: u.isAnonymous, name: u.displayName,
    emailVerified: u.emailVerified, provider: u.providerData[0]?.providerId || (u.isAnonymous ? 'anonymous' : 'password'),
  })
  const ref = (path) => doc(db, path)
  const col = (path) => collection(db, path)
  const toObj = (snap) => (snap.exists() ? { id: snap.id, ...snap.data() } : null)
  const buildQuery = (path, wheres = []) =>
    wheres.length ? query(col(path), ...wheres.map(([f, op, v]) => where(f, op, v))) : col(path)

  return {
    mode: 'firebase',
    // ── auth
    onAuth: (cb) => onAuthStateChanged(auth, (u) => cb(u ? userInfo(u) : null)),
    signInAnon: async () => (auth.currentUser ? auth.currentUser.uid : (await signInAnonymously(auth)).user.uid),
    signInEmail: async (email, pw) => (await signInWithEmailAndPassword(auth, email, pw)).user.uid,
    signUpEmail: async (email, pw) => {
      const { user } = await createUserWithEmailAndPassword(auth, email, pw)
      try { await sendEmailVerification(user) } catch (e) { console.warn('verify mail', e) }
      return user.uid
    },
    /** 인증 메일 다시 보내기 */
    sendVerification: () => sendEmailVerification(auth.currentUser),
    resetPassword: (email) => sendPasswordResetEmail(auth, email),
    /** 메일 인증 후 최신 상태 반영 (토큰 새로 받기) */
    reloadUser: async () => {
      if (!auth.currentUser) return null
      await auth.currentUser.reload()
      await auth.currentUser.getIdToken(true)
      return userInfo(auth.currentUser)
    },
    signInGoogle: async () => (await signInWithPopup(auth, new GoogleAuthProvider())).user.uid,
    signOut: () => signOut(auth),
    currentUid: () => auth.currentUser?.uid || null,

    // ── data
    get: async (path) => toObj(await getDoc(ref(path))),
    list: async (path, wheres) => (await getDocs(buildQuery(path, wheres))).docs.map(toObj),
    set: (path, data) => setDoc(ref(path), data),
    update: (path, data) => updateDoc(ref(path), data),
    merge: (path, data) => setDoc(ref(path), data, { merge: true }),
    inc: (n) => increment(n),
    union: (...v) => arrayUnion(...v),
    remove: (path) => deleteDoc(ref(path)),
    add: async (path, data) => (await addDoc(col(path), data)).id,
    batchSet: async (items) => {
      // items: [{path, data}] — 500개 단위로 나눠 커밋
      for (let i = 0; i < items.length; i += 450) {
        const b = writeBatch(db)
        items.slice(i, i + 450).forEach(({ path, data, del }) => (del ? b.delete(ref(path)) : b.set(ref(path), data)))
        await b.commit()
      }
    },
    /** 여러 쓰기를 한 번에(원자적으로) — ops: [{ type: 'set'|'update'|'merge', path, data }] */
    batch: (ops) => {
      const b = writeBatch(db)
      ops.forEach(({ type, path, data }) =>
        type === 'update' ? b.update(ref(path), data) : b.set(ref(path), data, type === 'merge' ? { merge: true } : {}))
      return b.commit()
    },
    newId: (path) => doc(col(path)).id,
    transaction: (fn) =>
      runTransaction(db, async (tx) =>
        fn({
          get: async (path) => toObj(await tx.get(ref(path))),
          set: (path, data) => tx.set(ref(path), data),
          update: (path, data) => tx.update(ref(path), data),
        }),
      ),
    onDoc: (path, cb, onErr) => onSnapshot(ref(path), (s) => cb(toObj(s)), onErr),
    onQuery: (path, wheres, cb, onErr) =>
      onSnapshot(buildQuery(path, wheres), (s) => cb(s.docs.map(toObj)), onErr),
  }
}
