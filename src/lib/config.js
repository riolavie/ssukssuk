// ─────────────────────────────────────────────
// 쑥쑥 우리반 — 게임 데이터 정의
// ─────────────────────────────────────────────

export const APP_NAME = '쑥쑥 우리반'

export const MOOD_EMOJIS = [
  { emoji: '😊', label: '뿌듯해요' },
  { emoji: '🔥', label: '열정 가득' },
  { emoji: '🌱', label: '자라는 중' },
  { emoji: '💡', label: '알게 됐어요' },
  { emoji: '🎉', label: '신나요' },
]

export const COMMENT_MAX = 15
export const HOLD_MS = 2500
export const COMBO_RATE = 0.8
export const COMBO_BONUS = 50 // 80% 달성 시 학급 공동 경험치 보너스(황금 열매)
export const CLASS_LEVEL_EXP = 300 // 학급 오브젝트 1레벨당 필요 경험치

export const DEFAULT_DEPARTMENTS = ['환경부', '학습부', '우유당번', '체육부', '도서부']

// 개인 성장 테마 — 5단계(0/25/50/75/100%)
export const THEMES = {
  plant: {
    id: 'plant',
    name: '반려 식물',
    desc: '씨앗을 심고 물을 주어 꽃을 피워요',
    color: 'from-lime-100 to-emerald-200',
    ring: '#22c55e',
    accent: 'text-emerald-700',
    chip: 'bg-emerald-100 text-emerald-700',
    actionEmoji: '💧',
    actionWord: '물 주기',
    stages: [
      { name: '씨앗', emoji: '🌰' },
      { name: '새싹', emoji: '🌱' },
      { name: '줄기와 잎', emoji: '🌿' },
      { name: '꽃봉오리', emoji: '🪴' },
      { name: '활짝 핀 꽃', emoji: '🌻' },
    ],
    finals: [
      { name: '해바라기', emoji: '🌻' },
      { name: '튤립', emoji: '🌷' },
      { name: '장미', emoji: '🌹' },
      { name: '벚꽃', emoji: '🌸' },
      { name: '사과나무', emoji: '🍎' },
      { name: '선인장꽃', emoji: '🌵' },
    ],
  },
  egg: {
    id: 'egg',
    name: '신비한 알',
    desc: '알을 따뜻하게 품어 수호동물로 키워요',
    color: 'from-amber-100 to-orange-200',
    ring: '#f59e0b',
    accent: 'text-orange-700',
    chip: 'bg-orange-100 text-orange-700',
    actionEmoji: '💛',
    actionWord: '사랑 주기',
    stages: [
      { name: '무늬 알', emoji: '🥚' },
      { name: '금 간 알', emoji: '🥚', cracked: true },
      { name: '아기 펫', emoji: '🐣' },
      { name: '청소년 펫', emoji: '🐥' },
      { name: '수호동물', emoji: '🐉' },
    ],
    finals: [
      { name: '드래곤', emoji: '🐉' },
      { name: '유니콘', emoji: '🦄' },
      { name: '아기 호랑이', emoji: '🐯' },
      { name: '부엉이', emoji: '🦉' },
      { name: '펭귄', emoji: '🐧' },
      { name: '여우', emoji: '🦊' },
    ],
  },
  space: {
    id: 'space',
    name: '우주 탐험',
    desc: '로켓을 만들어 새로운 행성에 착륙해요',
    color: 'from-indigo-100 to-violet-200',
    ring: '#8b5cf6',
    accent: 'text-violet-700',
    chip: 'bg-violet-100 text-violet-700',
    actionEmoji: '⭐',
    actionWord: '연료 넣기',
    stages: [
      { name: '설계도', emoji: '📐' },
      { name: '로켓 조립', emoji: '🔧' },
      { name: '발사 대기', emoji: '🚀', upright: true },
      { name: '우주 비행', emoji: '🚀' },
      { name: '행성 착륙', emoji: '🪐' },
    ],
    finals: [
      { name: '토성', emoji: '🪐' },
      { name: '달', emoji: '🌕' },
      { name: '지구', emoji: '🌏' },
      { name: '혜성', emoji: '☄️' },
      { name: '별자리', emoji: '🌌' },
      { name: '외계 친구', emoji: '👽' },
    ],
  },
  build: {
    id: 'build',
    name: '건축 프로젝트',
    desc: '빈 터에 벽돌을 쌓아 멋진 건물을 지어요',
    color: 'from-sky-100 to-cyan-200',
    ring: '#0ea5e9',
    accent: 'text-sky-700',
    chip: 'bg-sky-100 text-sky-700',
    actionEmoji: '🧱',
    actionWord: '벽돌 쌓기',
    stages: [
      { name: '빈 터', emoji: '🏞️' },
      { name: '기초 공사', emoji: '🧱' },
      { name: '골조 완성', emoji: '🏗️' },
      { name: '지붕 올리기', emoji: '🏠' },
      { name: '멋진 성 완공', emoji: '🏰' },
    ],
    finals: [
      { name: '멋진 성', emoji: '🏰' },
      { name: '박물관', emoji: '🏛️' },
      { name: '놀이공원', emoji: '🎡' },
      { name: '전망 타워', emoji: '🗼' },
      { name: '서커스 텐트', emoji: '🎪' },
      { name: '우리 학교', emoji: '🏫' },
    ],
  },
}

export const THEME_LIST = Object.values(THEMES)

export function stageIndex(exp) {
  if (exp >= 100) return 4
  if (exp >= 75) return 3
  if (exp >= 50) return 2
  if (exp >= 25) return 1
  return 0
}

/** 도감 이름으로 이모지/테마를 찾는다 */
export function findFinal(name) {
  for (const t of THEME_LIST) {
    const f = t.finals.find((x) => x.name === name)
    if (f) return { ...f, theme: t }
  }
  return { name, emoji: '⭐', theme: null }
}

/** 아직 모으지 않은 것을 우선으로 하여 완성형 하나를 뽑는다 */
export function pickFinal(themeId, collection = []) {
  const t = THEMES[themeId] || THEMES.plant
  const notYet = t.finals.filter((f) => !collection.includes(f.name))
  const pool = notYet.length ? notYet : t.finals
  return pool[Math.floor(Math.random() * pool.length)]
}

// 학급 공동 오브젝트 — 레벨 1~5
export const CLASS_OBJECTS = {
  tree: {
    id: 'tree',
    name: '벚꽃나무',
    bg: 'from-pink-100 via-rose-50 to-lime-100',
    bar: 'from-pink-400 to-rose-500',
    stages: [
      { name: '작은 묘목', emoji: '🌱' },
      { name: '어린 나무', emoji: '🌿' },
      { name: '튼튼한 나무', emoji: '🌳' },
      { name: '꽃봉오리 나무', emoji: '🌳', deco: '🌼' },
      { name: '만개한 벚꽃나무', emoji: '🌸', deco: '🌸' },
    ],
    particle: '🌸',
  },
  rocket: {
    id: 'rocket',
    name: '우주선',
    bg: 'from-indigo-200 via-violet-100 to-sky-100',
    bar: 'from-violet-500 to-indigo-500',
    stages: [
      { name: '설계 시작', emoji: '📐' },
      { name: '엔진 조립', emoji: '⚙️' },
      { name: '발사대 위', emoji: '🚀' },
      { name: '대기권 돌파', emoji: '🚀', deco: '☁️' },
      { name: '우주 정거장 도착', emoji: '🛰️', deco: '✨' },
    ],
    particle: '⭐',
  },
  village: {
    id: 'village',
    name: '우리 반 마을',
    bg: 'from-sky-100 via-cyan-50 to-amber-100',
    bar: 'from-sky-400 to-cyan-500',
    stages: [
      { name: '빈 들판', emoji: '🏞️' },
      { name: '첫 번째 집', emoji: '🏠' },
      { name: '작은 마을', emoji: '🏘️' },
      { name: '활기찬 마을', emoji: '🏘️', deco: '🎈' },
      { name: '꿈의 도시', emoji: '🏰', deco: '🎆' },
    ],
    particle: '🎈',
  },
}

export function classLevel(totalExp = 0) {
  const level = Math.floor(totalExp / CLASS_LEVEL_EXP) + 1
  const inLevel = totalExp % CLASS_LEVEL_EXP
  return { level, inLevel, pct: Math.round((inLevel / CLASS_LEVEL_EXP) * 100), stage: Math.min(level, 5) - 1 }
}

export const SAMPLE_MISSIONS = [
  { title: '아침 독서 10분', desc: '좋아하는 책을 10분 동안 읽어요', type: 'INSTANT', approverTag: '', exp: 10, requireComment: true, period: 'DAILY', active: true, icon: '📚' },
  { title: '내 자리 깨끗하게', desc: '책상 서랍과 주변 바닥을 정리해요', type: 'APPROVAL', approverTag: '환경부', exp: 15, requireComment: false, period: 'DAILY', active: true, icon: '🧹' },
  { title: '우유 다 마시기', desc: '오늘 나온 우유를 다 마셔요', type: 'APPROVAL', approverTag: '우유당번', exp: 10, requireComment: false, period: 'DAILY', active: true, icon: '🥛' },
  { title: '알림장 확인 받기', desc: '알림장을 쓰고 학습부에게 보여줘요', type: 'APPROVAL', approverTag: '학습부', exp: 15, requireComment: false, period: 'DAILY', active: true, icon: '📒' },
  { title: '친구 칭찬하기', desc: '친구의 좋은 점을 찾아 말해 줘요', type: 'INSTANT', approverTag: '', exp: 10, requireComment: true, period: 'DAILY', active: true, icon: '💌' },
  { title: '줄넘기 100개', desc: '쉬는 시간에 줄넘기 100개 도전!', type: 'INSTANT', approverTag: '', exp: 20, requireComment: true, period: 'WEEKLY', active: true, icon: '🏃' },
]

export const MISSION_ICONS = ['⭐', '📚', '🧹', '🥛', '📒', '💌', '🏃', '✏️', '🎨', '🎵', '🌏', '🧮', '🙋', '🤝', '🪴', '🍎', '🦷', '🗑️']
