import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { reviewLog } from '../lib/api'
import { timeAgo } from '../lib/date'
import { Button, Badge, Empty, useToast } from './ui'

/** 승인 대기 목록 — 부장 학생/교사 공용 */
export function ReviewList({ classId, logs, reviewer, selfId, emptyText = '확인할 미션이 없어요. 최고! 👍' }) {
  if (!logs) return null
  if (logs.length === 0) return <Empty emoji="🎈" title={emptyText} desc="친구들이 미션을 보내면 여기에 나타나요" />
  return (
    <ul className="space-y-3">
      {logs.map((l) => <ReviewItem key={l.id} log={l} classId={classId} reviewer={reviewer} isSelf={l.studentId === selfId} />)}
    </ul>
  )
}

function ReviewItem({ log, classId, reviewer, isSelf }) {
  const toast = useToast()
  const [busy, setBusy] = useState(null)
  const act = async (approve) => {
    setBusy(approve ? 'ok' : 'no')
    try {
      await reviewLog(classId, log.id, approve, reviewer)
      toast(approve ? `${log.studentName}의 미션을 승인했어요 ✅` : '반려했어요. 친구에게 다시 해 보자고 말해 주세요')
    } catch (e) {
      toast(e.message, 'error')
      setBusy(null)
    }
  }
  return (
    <li className="animate-slide-up flex flex-col sm:flex-row sm:items-center gap-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-amber-50 text-3xl">{log.missionIcon || '⭐'}</span>
        <div className="min-w-0">
          <p className="font-display text-xl text-slate-800">
            {log.studentNumber}번 {log.studentName}
          </p>
          <p className="text-slate-600 truncate">
            {log.missionTitle} <Badge className="bg-emerald-50 text-emerald-700 ml-1">+{log.exp}</Badge>
            {log.approverTag && <Badge className="bg-sky-50 text-sky-700 ml-1">{log.approverTag}</Badge>}
          </p>
          {(log.emoji || log.comment) && (
            <p className="mt-1 inline-block rounded-xl bg-slate-50 px-3 py-1 text-sm text-slate-700">
              {log.emoji} {log.comment}
            </p>
          )}
          <p className="text-xs text-slate-400 mt-1">{timeAgo(log.timestamp)}</p>
        </div>
      </div>
      {isSelf ? (
        <p className="text-sm text-slate-400 sm:w-40 text-center">내 미션은 다른 친구나 선생님이 확인해요</p>
      ) : (
        <div className="flex gap-2 sm:w-auto">
          <Button variant="secondary" className="flex-1 sm:flex-none" onClick={() => act(false)} loading={busy === 'no'} disabled={!!busy}>
            <X size={20} /> 반려
          </Button>
          <Button className="flex-[2] sm:flex-none sm:px-8" onClick={() => act(true)} loading={busy === 'ok'} disabled={!!busy}>
            <Check size={22} /> 승인
          </Button>
        </div>
      )}
    </li>
  )
}
