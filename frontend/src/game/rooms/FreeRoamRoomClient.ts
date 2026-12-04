import type { OutfitId } from '../../characters'
import type { RoomAccount } from '../../seaside/types'
import { SharedRoomClient, type MemberFacing, type RoomClientOptions, type SharedRoomView } from './SharedRoomClient'
import { roomEntryFetch } from './entry'

export type FreeRoamRoomKind = 'island' | 'garden'

export interface FreeRoamMember {
  user_id: number
  account: RoomAccount
  display: string
  sprite: RoomAccount
  outfit?: OutfitId
  seat: number | null
  pose: string
  x?: number | null
  y?: number | null
  facing?: MemberFacing
  moving?: boolean
}

export interface FreeRoamSnapshot {
  room: FreeRoamRoomKind
  epoch: string
  revision: number
  server_now_ms: number
  garden_rev?: number
  online_rooms?: Partial<Record<RoomAccount, string>>
  members: FreeRoamMember[]
}

export type FreeRoamView = SharedRoomView<FreeRoamSnapshot>

const integer = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const isAccount = (v: unknown): v is RoomAccount => v === 'bear' || v === 'her'

export function isFreeRoamSnapshot(room: FreeRoamRoomKind, value: unknown): value is FreeRoamSnapshot {
  if (!value || typeof value !== 'object') return false
  const s = value as Partial<FreeRoamSnapshot>
  if (
    s.room !== room ||
    typeof s.epoch !== 'string' ||
    !s.epoch ||
    !integer(s.revision) ||
    !integer(s.server_now_ms) ||
    !Array.isArray(s.members) ||
    s.members.length > 2
  ) {
    return false
  }
  const ids = new Set<number>()
  const accounts = new Set<RoomAccount>()
  for (const m of s.members) {
    if (
      !m ||
      !integer(m.user_id) ||
      m.user_id < 1 ||
      !isAccount(m.account) ||
      !isAccount(m.sprite) ||
      m.sprite !== m.account ||
      typeof m.display !== 'string' ||
      !m.display.trim() ||
      ids.has(m.user_id) ||
      accounts.has(m.account)
    ) {
      return false
    }
    ids.add(m.user_id)
    accounts.add(m.account)
  }
  return true
}

export type FreeRoamRoomClientOptions = Omit<RoomClientOptions<FreeRoamSnapshot>, 'root' | 'isSnapshot' | 'version'> & {
  room: FreeRoamRoomKind
}

/** 主岛与海风花圃通用的实时自由漫步房间客户端。 */
export class FreeRoamRoomClient extends SharedRoomClient<FreeRoamSnapshot> {
  constructor(options: FreeRoamRoomClientOptions) {
    const { room, ...rest } = options
    super({
      ...rest,
      root: `/api/rooms/${room}`,
      isSnapshot: (value): value is FreeRoamSnapshot => isFreeRoamSnapshot(room, value),
      version: (s) => s.garden_rev ?? 0,
      environment: { ...rest.environment, fetch: roomEntryFetch(rest.environment?.fetch) },
    })
  }
}
