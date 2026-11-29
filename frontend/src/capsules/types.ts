import { api } from '../api/client'

export type CapsuleMarkerStyle = 'soil' | 'pebble' | 'clover'
export type CapsuleUnlockMode = 'on_find' | 'scheduled'

export interface CapsuleFieldTrace {
  tree_id: string
  marker_style: CapsuleMarkerStyle
  is_mine: boolean
  mature_signal: boolean
}

export interface CapsuleAttachment {
  id: string
  owner: string
  width: number
  height: number
  original_name: string
  urls: {
    original: string
    display: string
    thumb: string
  }
}

export interface CapsuleItem {
  id: number
  tree_id: string
  tree_name: string
  author: string
  author_display: string
  marker_style: CapsuleMarkerStyle
  unlock_mode: CapsuleUnlockMode
  unlock_date: string | null
  note: string
  attachment_id: string
  attachment: CapsuleAttachment | null
  created_at: string
  opened_at: string | null
  opened_by: string
  opened_by_display: string
  locked?: boolean
  days_left?: number
}

export type CapsuleInspectResult =
  | {
      status: 'locked'
      tree_id: string
      tree_name: string
      marker_style: CapsuleMarkerStyle
      unlock_date: string
      days_left: number
      buried_at: string
      is_mine: false
    }
  | {
      status: 'opened'
      just_opened: boolean
      capsule: CapsuleItem
    }
  | {
      status: 'mine_waiting'
      locked: boolean
      unlock_date: string | null
      days_left: number
      can_open_own: boolean
      capsule: CapsuleItem
    }

export interface CapsuleArchiveResponse {
  opened: CapsuleItem[]
  mine_buried: CapsuleItem[]
}

export async function fetchCapsuleField(): Promise<CapsuleFieldTrace[]> {
  const res = await api<{ traces: CapsuleFieldTrace[] }>('/api/capsules/field')
  return res.traces ?? []
}

export async function fetchCapsuleArchive(): Promise<CapsuleArchiveResponse> {
  return api<CapsuleArchiveResponse>('/api/capsules/archive')
}

export async function buryCapsule(payload: {
  tree_id: string
  marker_style: CapsuleMarkerStyle
  unlock_mode: CapsuleUnlockMode
  unlock_date: string | null
  note: string
  attachment_id: string
}): Promise<CapsuleItem> {
  const res = await api<{ ok: boolean; capsule: CapsuleItem }>('/api/capsules', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return res.capsule
}

export async function inspectTreeCapsule(
  treeId: string,
  openOwn = false,
): Promise<CapsuleInspectResult> {
  return api<CapsuleInspectResult>(`/api/capsules/${encodeURIComponent(treeId)}/inspect`, {
    method: 'POST',
    body: JSON.stringify({ open_own: openOwn }),
  })
}

export async function retrieveOwnCapsule(capsuleId: number): Promise<void> {
  await api(`/api/capsules/${capsuleId}`, { method: 'DELETE' })
}
