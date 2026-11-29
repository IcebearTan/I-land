import type { RoomAccount, RoomConnectionState, RoomMember, RoomPose } from '../seaside/types'
import type { Phase } from '../game/EventBus'

export interface GroveSnapshot {
  room: 'grove'
  epoch: string
  revision: number
  server_now_ms: number
  members: RoomMember[]
}

export interface GroveView {
  state: RoomConnectionState
  pending: boolean
  snapshot?: GroveSnapshot
  message?: string
}

export interface GroveState {
  pose: 'arriving' | RoomPose
  phase: Phase
  time: string
  connection: Pick<GroveView, 'state' | 'pending' | 'message'>
  members: RoomMember[]
  companion?: RoomMember
  notice?: string
}

const finiteEpoch = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 8_640_000_000_000_000
const integer = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const isAccount = (v: unknown): v is RoomAccount => v === 'bear' || v === 'her'

/** 校验服务端下发的《古树荫下》完整房间快照。 */
export function isGroveSnapshot(value: unknown): value is GroveSnapshot {
  if (!value || typeof value !== 'object') return false
  const data = value as Partial<GroveSnapshot>
  if (
    data.room !== 'grove' ||
    typeof data.epoch !== 'string' ||
    !data.epoch ||
    !integer(data.revision) ||
    !finiteEpoch(data.server_now_ms) ||
    !Array.isArray(data.members) ||
    data.members.length > 2
  ) {
    return false
  }
  const ids = new Set<number>()
  const accounts = new Set<RoomAccount>()
  const seats = new Set<number>()
  for (const member of data.members) {
    if (
      !member ||
      !integer(member.user_id) ||
      member.user_id < 1 ||
      !isAccount(member.account) ||
      !isAccount(member.sprite) ||
      member.sprite !== member.account ||
      typeof member.display !== 'string' ||
      !member.display.trim() ||
      !(member.seat === 0 || member.seat === 1) ||
      !['seated', 'standing', 'leaning'].includes(member.pose) ||
      ids.has(member.user_id) ||
      accounts.has(member.account) ||
      seats.has(member.seat)
    ) {
      return false
    }
    ids.add(member.user_id)
    accounts.add(member.account)
    seats.add(member.seat)
  }
  return true
}
