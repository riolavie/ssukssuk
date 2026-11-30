import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/** 학생 접속용 링크 — 학급 코드가 미리 채워져 바로 이름 고르기로 이동 */
export const joinUrl = (code) => `${location.origin}${location.pathname}#/join/${code}`

export function QR({ text, size = 240, className }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    QRCode.toDataURL(text, { width: size * 2, margin: 1, errorCorrectionLevel: 'M' }).then(setSrc).catch(() => setSrc(''))
  }, [text, size])
  if (!src) return <div style={{ width: size, height: size }} className={className} />
  return <img src={src} width={size} height={size} alt="학생 접속 QR 코드" className={className} style={{ imageRendering: 'pixelated' }} />
}
