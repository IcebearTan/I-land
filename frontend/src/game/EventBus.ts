import mitt from 'mitt'
import type { CharacterId, OutfitId } from '../characters'
import type { AudioContextInfo, AudioSettings, AudioStatus } from '../audio/types'
import type { SceneryRate, SceneryTime } from '../seaside/clock'
import type { RoomMember, RoomPose, RoomView } from '../seaside/types'
import type { DecorId, HomePlacement } from '../interior/decorCatalog'
import type { HomeMember, HomeView } from '../interior/room'
import type { StudyAudioMode, StudySceneState, StudySnapshot } from '../study/types'
import type { FlowerId, GardenState } from '../garden/types'
import type { CapsuleFieldTrace } from '../capsules/types'
import type { GroveState } from '../grove/types'

export interface IslandIdentity { character: CharacterId; display: string; account?: 'bear' | 'her'; outfit?: OutfitId }
export type SceneId = 'login' | 'island' | 'seaside' | 'interior' | 'study' | 'garden' | 'grove'
export type RealtimeRoomId = 'island' | 'garden' | 'interior' | 'study' | 'seaside' | 'grove'
export interface IslandEntry extends IslandIdentity { returnPoint?: { x: number; y: number } }
export interface SceneState { scene: SceneId; transitioning: boolean }
export interface SeasideState {
  pose: 'arriving' | RoomPose
  clock: SceneryTime
  connection: Pick<RoomView, 'state' | 'pending' | 'message'>
  members: RoomMember[]
  companion?: RoomMember
  notice?: string
}

/** 位置留在 Phaser；成员、坐席与电视由独立小屋房间确认。 */
export interface InteriorState {
  pose: 'walking' | 'approaching' | 'seated'
  seat: 0 | 1 | null
  television: boolean
  channel: 0 | 1 | 2
  phase: Phase
  nearTelevision: boolean
  nearSofa: boolean
  connection: Pick<HomeView, 'state' | 'pending' | 'message'>
  members: HomeMember[]
  companion?: HomeMember
  notice?: string
}

/**
 * 游戏层（Phaser）与 UI 层（React）之间唯一允许的通信通道。
 * 规则：Phaser 不知道 React 存在，React 不碰 canvas。
 */
export type PanelName =
  | 'mailbox'
  | 'calendar'
  | 'bottle'
  | 'settings'
  | 'lighthouse'
  | 'capsule'
  | 'wardrobe'
  | 'warehouse'
  | 'parcel'

export interface DecorateModeState {
  active: boolean
  scene: 'home' | 'study'
  inventory: Record<string, number>
  otherUsed: Record<string, number>
  draft: HomePlacement[]
  fixtures: Record<string, string>
  selectedIdx: number | null
  placingItem: DecorId | null
  placingFlipped: boolean
  hint?: string
}

export interface LighthouseSignal {
  preset: string
  label: string
  color: string
  message: string
  updated_by: string
  updated_by_display: string
  updated_at: string | null
}

export interface DayTick {
  time: string
  phase: Phase
}

export type GameEvents = {
  /** 游戏每秒发出：现实时间与岛上时段（昼夜 tint 依据） */
  DAY_TICK: DayTick
  /** Phaser 资源加载进度（0..1），供码头加载进度条实时显示 */
  BOOT_PROGRESS: { progress: number }
  /** Phaser 场景就绪（App 收到后按登录态决定停在哪） */
  GAME_READY: Record<string, never>
  /** React → 游戏：登录成功/已登录，上岛 */
  ENTER_ISLAND: IslandIdentity
  /** React → 游戏：从码头准备页一键直达阁楼书房 */
  ENTER_STUDY: IslandIdentity
  /** 登录之后的改名/形象更新不承担导航。 */
  IDENTITY_CHANGED: IslandIdentity
  /** 场景就绪独立于登录 GAME_READY；常驻导航场景持有可重取快照。 */
  SCENE_READY: { scene: SceneId; identity?: IslandIdentity }
  SCENE_CHANGED: SceneState
  SCENE_REQUEST_STATE: Record<string, never>
  ONLINE_ROOMS_UPDATED: { onlineRooms: Partial<Record<'bear' | 'her', RealtimeRoomId>> }
  TRAVEL_REQUEST: { from: Exclude<SceneId, 'login'>; to: Exclude<SceneId, 'login'>; returnPoint?: { x: number; y: number } }
  INTERIOR_STATE: InteriorState
  INTERIOR_REQUEST_STATE: Record<string, never>
  INTERIOR_ACTION: { action: 'stand' | 'sit-left' | 'sit-right' | 'tv-toggle' | 'tv-next' | 'reconnect' }
  SEASIDE_STATE: SeasideState
  SEASIDE_REQUEST_STATE: Record<string, never>
  SEASIDE_ACTION: { action: 'sit' | 'stand' | 'lean' | 'unlean' }
  SEASIDE_RECONNECT: Record<string, never>
  SEASIDE_TOGGLE_CLOCK: Record<string, never>
  GROVE_STATE: GroveState
  GROVE_REQUEST_STATE: Record<string, never>
  GROVE_ACTION: { action: 'sit' | 'stand' | 'lean' | 'unlean' }
  GROVE_RECONNECT: Record<string, never>
  STUDY_STATE: StudySceneState
  STUDY_REQUEST_STATE: Record<string, never>
  STUDY_RECONNECT: Record<string, never>
  STUDY_AUDIO_MODE: { mode: StudyAudioMode }
  STUDY_SYNC_SNAPSHOT: StudySnapshot
  STUDY_SPEECH_BUBBLE: { sender: 'bear' | 'her'; text: string; hasImage?: boolean; isMine?: boolean }
  STUDY_ROOF_STATUS: { lit: boolean; companionFocusing?: boolean; companionName?: string }
  STUDY_INTERACTION_NOTICE: { text: string; focusTab?: 'timer' | 'chat' }
  STUDY_POSE_CHANGED: { pose: 'walking' | 'seated' }
  STUDY_POSE_REQUEST: { action: 'sit' | 'stand' }
  GARDEN_STATE_UPDATED: GardenState
  GARDEN_REQUEST_STATE: Record<string, never>
  GARDEN_REFRESH_REQUEST: Record<string, never>
  GARDEN_PLOT_SELECTED: { slot: number | null }
  GARDEN_SELECT_SLOT: { slot: number | null }
  GARDEN_OPEN_MODAL: { modal: 'almanac' | 'bouquets' }
  GARDEN_UI_BUSY: { busy: boolean }
  GARDEN_EFFECT: { type: 'plant' | 'water' | 'harvest'; slot: number; coNurtured?: boolean; flowerId?: FlowerId }
  SESSION_EXPIRED: Record<string, never>
  SEASIDE_CLOCK_REQUEST: { action: 'rate'; rate: SceneryRate } | { action: 'reset' }
  /** React → 游戏：下岛回登录 */
  EXIT_TO_LOGIN: Record<string, never>
  MOVE_INPUT: { x: number; y: number }
  INTERACT: Record<string, never>
  INTERACT_SECONDARY: Record<string, never>
  INTERACT_TERTIARY: Record<string, never>
  INTERACTION_CHANGED: { label: string | null; secondaryLabel?: string | null; tertiaryLabel?: string | null }
  INTERACTION_REQUEST_STATE: Record<string, never>
  CAPSULE_FIELD_UPDATED: { traces: CapsuleFieldTrace[] }
  CAPSULE_REQUEST_FIELD: Record<string, never>
  OPEN_CAPSULE_BURY: { treeId: string; treeName: string; isAncient?: boolean; hasMine?: boolean }
  OPEN_CAPSULE_INSPECT: { treeId: string; treeName: string; viaDig?: boolean }
  TREE_WHISPER: { text: string }
  OPEN_MAILBOX: { unread: number }
  MAILBOX_UNREAD_CHANGED: { count: number }
  OPEN_CALENDAR: Record<string, never>
  OPEN_LIGHTHOUSE: Record<string, never>
  LIGHTHOUSE_UPDATED: LighthouseSignal
  TREE_SFX: { kind: 'rustle' | 'chime' | 'seal' | 'unbox' }
  OPEN_BOTTLE: { id: string }
  OPEN_SETTINGS: Record<string, never>
  OPEN_WARDROBE: Record<string, never>
  OPEN_WAREHOUSE: { tab?: 'decor' | 'keepsakes' }
  OPEN_PARCEL_SIGN: { parcelId?: number }
  OPEN_PARCEL_SEND: Record<string, never>
  INTERIOR_DECORATE_START: {
    scene?: 'home' | 'study'
    inventory: Record<string, number>
    otherUsed?: Record<string, number>
    placements: HomePlacement[]
    fixtures?: Record<string, string>
    initialItem?: DecorId | null
  }
  INTERIOR_DECORATE_CMD:
    | { action: 'select-item'; itemId: DecorId | null }
    | { action: 'set-fixture'; slot: string; styleId: string }
    | { action: 'flip' }
    | { action: 'remove-selected' }
    | { action: 'cancel' }
    | { action: 'saved'; placements: HomePlacement[]; fixtures?: Record<string, string> }
  INTERIOR_DECORATE_STATE: DecorateModeState
  INTERIOR_DECOR_SYNC: { scene?: 'home' | 'study'; placements: HomePlacement[]; fixtures?: Record<string, string> }
  /** 声音场景启动/重建后，UI 重发当前账号与偏好快照 */
  AUDIO_READY: Record<string, never>
  AUDIO_REQUEST_STATE: Record<string, never>
  AUDIO_SESSION: { active: boolean }
  AUDIO_SETTINGS: AudioSettings
  /** 设置中的继续播放入口；同步发出，避免等待保存后错过交互授权 */
  AUDIO_UNLOCK: Record<string, never>
  AUDIO_CONTEXT: AudioContextInfo
  AUDIO_STATUS: AudioStatus
  PANEL_OPENED: { panel: PanelName }
  PANEL_CLOSED: { panel: PanelName }
}

export type Phase = 'dawn' | 'day' | 'dusk' | 'night'

export const eventBus = mitt<GameEvents>()
