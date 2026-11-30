const pad = (n) => String(n).padStart(2, '0')

export function ymd(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** 이번 주 월요일 YYYY-MM-DD */
export function weekStart(d = new Date()) {
  const x = new Date(d)
  const day = (x.getDay() + 6) % 7 // 월=0
  x.setDate(x.getDate() - day)
  return ymd(x)
}

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const x = new Date(y, m - 1, d)
  x.setDate(x.getDate() + n)
  return ymd(x)
}

export function prettyDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const x = new Date(y, m - 1, d)
  const w = '일월화수목금토'[x.getDay()]
  return `${m}월 ${d}일 (${w})`
}

export function timeAgo(ts) {
  const s = Math.floor((Date.now() - ts) / 1000)
  if (s < 10) return '방금'
  if (s < 60) return `${s}초 전`
  if (s < 3600) return `${Math.floor(s / 60)}분 전`
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`
  return `${Math.floor(s / 86400)}일 전`
}

export function hm(ts) {
  const d = new Date(ts)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
