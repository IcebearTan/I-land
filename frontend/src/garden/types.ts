import { api } from '../api/client'

export type FlowerId =
  | 'sunflower'
  | 'daisy'
  | 'bluebell'
  | 'tulip'
  | 'rose'
  | 'lavender'
  | 'lily'
  | 'cotton'
  | 'snowdrop'
  | 'camellia'
  | 'wintersweet'
  | 'winterberry'
  | 'strawberry'
  | 'chestnut'
  | 'poinsettia'
  | 'mistletoe'
export type PlotStage = 'empty' | 'seed' | 'sprout' | 'bud' | 'bloom'
export type CropCategory = 'flower' | 'crop'
export type CropSeasonGroup = 'spring' | 'winter' | 'all'

export interface GardenPlotState {
  slot: number
  flower_id: FlowerId | ''
  stage: PlotStage
  progress: number
  remaining_seconds: number
  grow_seconds: number
  planted_by: string
  planted_by_display: string
  planted_at_ms: number
  co_nurtured: boolean
  off_season?: boolean
  soil_wet: boolean
  can_water: boolean
  next_water_in_seconds: number
  watered_by: string[]
  last_watered_by: string
  last_watered_by_display: string
  last_watered_at_ms: number
  note: string
  note_by: string
  note_by_display: string
  version: number
}

export interface GardenAlmanacItem {
  id: FlowerId
  name: string
  grow_seconds: number
  meaning: string
  unlock_type: 'starter' | 'harvests' | 'co_nurtured' | 'winter_harvests' | 'winter_co_nurtured'
  unlock_target: number
  unlock_hint: string
  night_glow: boolean
  accent: string
  season_group?: CropSeasonGroup
  seasons?: string[]
  category?: CropCategory
  edible?: boolean
  in_season?: boolean
  unlocked: boolean
  discovered: boolean
  starlight_discovered: boolean
  harvest_count: number
  co_nurtured_count: number
  first_harvested_at: string | null
  first_harvested_by: string
  first_harvested_by_display: string
  my_basket: number
}

export interface GardenBouquetItem {
  id: number
  from_user: string
  from_display: string
  to_user: string
  to_display: string
  flower_id: FlowerId
  flower_name: string
  co_nurtured: boolean
  message: string
  created_at: string
  opened_at: string | null
  unread: boolean
}

export interface GardenVaseState {
  flower_id: FlowerId | ''
  flower_name: string
  co_nurtured: boolean
  updated_by: string
  updated_by_display: string
  updated_at: string | null
}

export interface GardenStats {
  blooming_count: number
  growing_count: number
  empty_count: number
  can_water_count: number
  unopened_bouquets: number
  total_harvests: number
  total_co_nurtured: number
  winter_harvests?: number
  winter_co_nurtured?: number
  edible_basket_count?: number
  discovered_count: number
  starlight_count: number
  catalog_total: number
  in_season_discovered_count?: number
  in_season_catalog_total?: number
}

export interface GardenState {
  actor: 'bear' | 'her'
  season?: string
  slot_count: number
  server_now_ms: number
  plots: GardenPlotState[]
  almanac: GardenAlmanacItem[]
  bouquets: GardenBouquetItem[]
  vase: GardenVaseState
  stats: GardenStats
}

export interface GardenHarvestResult {
  ok: boolean
  harvested: {
    flower_id: FlowerId
    flower_name: string
    co_nurtured: boolean
    is_new_discovery: boolean
    is_new_starlight: boolean
    bouquet_id: number | null
  }
  state: GardenState
}

export interface GardenWaterResult {
  ok: boolean
  bonus_added_seconds: number
  triggered_co_nurture: boolean
  cooldown_seconds: number
  state: GardenState
}

export const fetchGarden = () => api<GardenState>('/api/garden')

export const plantPlot = (slot: number, flower_id: FlowerId, note = '') =>
  api<{ ok: boolean; state: GardenState }>(`/api/garden/plots/${slot}/plant`, {
    method: 'POST',
    body: JSON.stringify({ flower_id, note }),
  })

export const waterPlot = (slot: number) =>
  api<GardenWaterResult>(`/api/garden/plots/${slot}/water`, { method: 'POST' })

export const updatePlotNote = (slot: number, note: string) =>
  api<{ ok: boolean; state: GardenState }>(`/api/garden/plots/${slot}/note`, {
    method: 'PUT',
    body: JSON.stringify({ note }),
  })

export const harvestPlot = (slot: number, send_to_partner = false, message = '') =>
  api<GardenHarvestResult>(`/api/garden/plots/${slot}/harvest`, {
    method: 'POST',
    body: JSON.stringify({ send_to_partner, message }),
  })

export const clearPlot = (slot: number) =>
  api<{ ok: boolean; state: GardenState }>(`/api/garden/plots/${slot}`, { method: 'DELETE' })

export const sendBouquet = (flower_id: FlowerId, message = '') =>
  api<{ ok: boolean; bouquet_id: number; state: GardenState }>('/api/garden/bouquets', {
    method: 'POST',
    body: JSON.stringify({ flower_id, message }),
  })

export const openBouquet = (bouquet_id: number) =>
  api<{ ok: boolean; state: GardenState }>(`/api/garden/bouquets/${bouquet_id}/open`, { method: 'POST' })

export const updateVase = (flower_id: FlowerId | '', co_nurtured = false) =>
  api<{ ok: boolean; state: GardenState }>('/api/garden/vase', {
    method: 'PUT',
    body: JSON.stringify({ flower_id, co_nurtured }),
  })

export function formatGardenDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  if (s <= 0) return '已盛开'
  const h = Math.floor(s / 3600)
  const m = Math.ceil((s % 3600) / 60)
  if (h >= 1) return m > 0 ? `${h}小时${m}分` : `${h}小时`
  return `${Math.max(1, m)}分钟`
}
