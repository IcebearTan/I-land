import { isRoomSelf } from '../../seaside/types'
import type { RoomAccount, RoomTiming, RoomConnectionState } from '../../seaside/types'

export type MemberFacing = 'up' | 'down' | 'left' | 'right'
export type OnlineRoomId = 'island' | 'garden' | 'interior' | 'study' | 'seaside' | 'grove'
export type OnlineRoomsMap = Partial<Record<RoomAccount, OnlineRoomId>>

const onlineRoomsListeners = new Set<(rooms: OnlineRoomsMap) => void>()

export function subscribeOnlineRooms(listener: (rooms: OnlineRoomsMap) => void): () => void {
  onlineRoomsListeners.add(listener)
  return () => { onlineRoomsListeners.delete(listener) }
}

export interface MemberPosUpdate {
  account: RoomAccount
  x: number
  y: number
  facing: MemberFacing
  moving: boolean
}

export interface RoomSnapshotBase {
  epoch: string; revision: number; server_now_ms: number
  online_rooms?: Partial<Record<RoomAccount, string>>
  members: {
    account: RoomAccount; user_id: number; pose?: string; seat?: number | null
    x?: number | null; y?: number | null; facing?: MemberFacing; moving?: boolean
  }[]
}
export interface SharedRoomView<S> {
  state: RoomConnectionState; pending: boolean; snapshot?: S; message?: string
}
const HEARTBEAT_MS = 10_000
const FALLBACK_HEARTBEAT_MS = 3_500
const REQUEST_TIMEOUT_MS = 8_000
const WS_CONNECT_TIMEOUT_MS = 6_000
const WS_POS_THROTTLE_MS = 95
const REST_POS_THROTTLE_MS = 450
const VALID_REALTIME_ROOMS = new Set<string>(['island', 'garden', 'interior', 'study', 'seaside', 'grove'])
const VALID_FACINGS = new Set<string>(['up', 'down', 'left', 'right'])
type Timer = ReturnType<typeof globalThis.setTimeout>

export interface RoomSocket {
  onopen: ((event: Event) => void) | null
  onmessage: ((event: MessageEvent) => void) | null
  onclose: ((event: CloseEvent) => void) | null
  onerror: ((event: Event) => void) | null
  readyState?: number
  send?(data: string): void
  close(code?: number, reason?: string): void
}

/** 注入网络、单调时间与生命周期，测试不依赖真人账号或真实数据库。 */
export interface RoomClientEnvironment {
  fetch: typeof globalThis.fetch
  socket: (url: string) => RoomSocket
  socketUrl: (leaseId: string) => string
  now: () => number
  uuid: () => string
  setTimeout: (callback: () => void, delay: number) => Timer
  clearTimeout: (timer: Timer) => void
  visible: () => boolean
  onVisibility: (callback: (visible: boolean) => void) => () => void
  onPageHide: (callback: () => void) => () => void
}

export interface RoomClientOptions<S extends RoomSnapshotBase> {
  root: string
  isSnapshot: (value: unknown) => value is S
  version: (snapshot: S) => number
  account: RoomAccount
  onStatus: (view: SharedRoomView<S>) => void
  onSnapshot: (snapshot: S, timing: RoomTiming) => void
  onMemberPos?: (pos: MemberPosUpdate) => void
  initialPosition?: () => { x: number; y: number; facing?: MemberFacing } | null
  environment?: Partial<RoomClientEnvironment>
}

function browserEnvironment(root: string): RoomClientEnvironment {
  return {
    fetch: (...args) => globalThis.fetch(...args),
    socket: url => new WebSocket(url),
    socketUrl: leaseId => {
      const url = new URL(`${root}/events`, window.location.href)
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
      url.searchParams.set('lease_id', leaseId)
      return url.href
    },
    now: () => performance.now(), uuid: () => {
      if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
      // 手机访问局域网 HTTP 时 randomUUID 未必可用；页面 ID 仍保持 RFC 4122 v4 格式。
      const bytes = crypto.getRandomValues(new Uint8Array(16))
      bytes[6] = (bytes[6] & 0x0f) | 0x40
      bytes[8] = (bytes[8] & 0x3f) | 0x80
      const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
    },
    setTimeout: (callback, delay) => globalThis.setTimeout(callback, delay),
    clearTimeout: timer => globalThis.clearTimeout(timer),
    visible: () => document.visibilityState !== 'hidden',
    onVisibility: callback => {
      const listener = () => callback(document.visibilityState !== 'hidden')
      document.addEventListener('visibilitychange', listener)
      window.addEventListener('pageshow', listener)
      return () => {
        document.removeEventListener('visibilitychange', listener)
        window.removeEventListener('pageshow', listener)
      }
    },
    onPageHide: callback => {
      window.addEventListener('pagehide', callback)
      return () => window.removeEventListener('pagehide', callback)
    },
  }
}

class RoomRequestError extends Error {
  constructor(readonly status: number, readonly detail: { code?: string; reason?: string; message?: string; snapshot?: unknown }) {
    super(detail.message ?? `房间请求失败（${status}）`)
  }
}

/**
 * 每次房间进场创建一份，退出销毁。
 * REST join 确认身份与完整快照后立即入场，WS 作为实时推送通道在后台建立并无感重连，
 * 网络偶发抖动时由 HTTP 心跳无缝兜底，避免把正在房间的玩家踢出画面。
 */
export class SharedRoomClient<S extends RoomSnapshotBase> {
  private readonly env: RoomClientEnvironment
  private clientId: string
  private view: SharedRoomView<S> = { state: 'joining', pending: false }
  private started = false
  private disposed = false
  private generation = 0
  private leaseId?: string
  private socket?: RoomSocket
  private wsLive = false
  private wsRetryAttempt = 0
  private heartbeatFailures = 0
  private heartbeatIntervalMs = HEARTBEAT_MS
  private retryAttempt = 0
  private retryTimer?: Timer
  private heartbeatTimer?: Timer
  private socketTimer?: Timer
  private socketRetryTimer?: Timer
  private controllers = new Set<AbortController>()
  private disposers: (() => void)[] = []
  private lastSnapshot?: S
  private retiredEpochs = new Set<string>()
  private deferredLeaves = new Set<string>()
  private cleanup: Promise<void> = Promise.resolve()
  private overdueLeaves = new Set<string>()
  private lastSentPos: { x: number; y: number; facing: MemberFacing; moving: boolean; at: number } | null = null
  private lastRestPosAt = 0

  constructor(private readonly options: RoomClientOptions<S>) {
    this.env = { ...browserEnvironment(options.root), ...options.environment }
    this.clientId = this.env.uuid()
  }

  get status(): SharedRoomView<S> { return this.view }

  start(): void {
    if (this.disposed || this.started) return
    this.started = true
    this.disposers = [this.env.onVisibility(visible => this.visibility(visible)), this.env.onPageHide(() => this.suspend())]
    if (this.env.visible()) void this.connect(false)
    else this.publish({ state: 'away', pending: false, message: '回来时，会重新确认房间的位置。' })
  }

  /** 接管后只有这个显式动作生成新页面身份，自动重连始终复用旧 ID。 */
  retry(): void {
    if (this.disposed) return
    if (!this.started) { this.start(); return }
    if (this.view.state === 'connected' || this.view.state === 'joining') return
    if (this.view.state === 'expired') return
    if (!this.env.visible()) { this.suspend(); return }
    if (this.view.state === 'taken-over' || this.overdueLeaves.size > 0) {
      this.clientId = this.env.uuid()
      // 显式重入使用新 ID；超时的旧 leave 不能影响新 lease，不需要再等旧请求。
      this.cleanup = Promise.resolve()
      this.overdueLeaves.clear()
    }
    this.invalidate(true)
    this.retryAttempt = 0
    void this.connect(false)
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.invalidate(true)
    for (const dispose of this.disposers) dispose()
    this.disposers = []
    this.view = { state: 'away', pending: false }
  }

  /** 上报本地角色实时坐标与移动态；WS 畅通时零开销直发，WS 降级时自动低频 REST 兜底。 */
  sendPosition(x: number, y: number, facing: MemberFacing, moving: boolean): void {
    if (this.disposed || this.view.state !== 'connected' || !this.leaseId) return
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    const rx = Math.round(x * 100) / 100
    const ry = Math.round(y * 100) / 100
    const now = this.env.now()
    const prev = this.lastSentPos
    const stoppedNow = Boolean(prev?.moving && !moving)
    const startedNow = Boolean(prev && !prev.moving && moving)
    const facingChanged = prev?.facing !== facing
    const movedEnough = !prev || Math.hypot(rx - prev.x, ry - prev.y) >= 0.75
    if (!stoppedNow && !startedNow && !facingChanged && !movedEnough) return

    const canSendWs = Boolean(
      this.wsLive &&
      this.socket &&
      typeof this.socket.send === 'function' &&
      (this.socket.readyState === undefined || this.socket.readyState === 1),
    )
    if (canSendWs) {
      if (!stoppedNow && !startedNow && prev && now - prev.at < WS_POS_THROTTLE_MS) return
      this.lastSentPos = { x: rx, y: ry, facing, moving, at: now }
      try {
        this.socket!.send!(JSON.stringify({ type: 'move', x: rx, y: ry, facing, moving }))
      } catch {
        // WS 异常交由 onclose/onerror 重连流程处理
      }
      return
    }
    if (!stoppedNow && now - this.lastRestPosAt < REST_POS_THROTTLE_MS) return
    this.lastRestPosAt = now
    this.lastSentPos = { x: rx, y: ry, facing, moving, at: now }
    void this.env.fetch(`${this.options.root}/position`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lease_id: this.leaseId, x: rx, y: ry, facing, moving }),
    }).catch(() => {})
  }

  private emitOnlineRooms(raw: unknown): void {
    if (!raw || typeof raw !== 'object') return
    const out: OnlineRoomsMap = {}
    for (const key of ['bear', 'her'] as const) {
      const val = (raw as Record<string, unknown>)[key]
      if (typeof val === 'string' && VALID_REALTIME_ROOMS.has(val)) {
        out[key] = val as OnlineRoomId
      }
    }
    for (const listener of onlineRoomsListeners) listener(out)
  }

  private publish(view: SharedRoomView<S>): void {
    if (this.disposed) return
    this.view = view
    this.options.onStatus(view)
  }

  private async connect(reconnecting: boolean): Promise<void> {
    if (this.disposed || !this.env.visible()) return
    const generation = ++this.generation
    this.publish({ state: reconnecting ? 'reconnecting' : 'joining', pending: false,
      message: reconnecting ? '正在重新连接房间。' : '正在确认房间状态。' })
    try {
      // 同页面后台返回仍用相同 client_id；先让旧 leave 完成，避免它清掉幂等 join 复用的租约。
      await this.cleanup
      if (!this.current(generation)) return
      if (this.overdueLeaves.size > 0) {
        this.terminal('error', '旧连接还在收尾，重新加入就能换一个位置。')
        return
      }
      const joinBody: Record<string, unknown> = {
        client_id: this.clientId, connection_generation: generation, expected_account: this.options.account,
      }
      const initPos = this.options.initialPosition?.()
      if (initPos && Number.isFinite(initPos.x) && Number.isFinite(initPos.y)) {
        joinBody.x = Math.round(initPos.x * 100) / 100
        joinBody.y = Math.round(initPos.y * 100) / 100
        if (initPos.facing) joinBody.facing = initPos.facing
      }
      if (reconnecting && this.lastSnapshot) {
        const previousSelf = this.lastSnapshot.members.find(member => member.account === this.options.account)
        if (previousSelf && (previousSelf.pose === 'seated' || previousSelf.pose === 'leaning')) {
          joinBody.resume_pose = previousSelf.pose
          if (previousSelf.seat === 0 || previousSelf.seat === 1) joinBody.resume_seat = previousSelf.seat
        }
      }
      const { data, timing } = await this.request('join', 'POST', joinBody)
      const result = data as { lease_id?: unknown; snapshot?: unknown; self?: unknown }
      if (typeof result.lease_id !== 'string' || !result.lease_id || !this.options.isSnapshot(result.snapshot)) {
        throw new RoomRequestError(502, { message: '房间状态暂时无法确认，请稍后再试。' })
      }
      if (!this.current(generation)) {
        if (!this.disposed && this.env.visible() && ['joining', 'reconnecting'].includes(this.view.state)) {
          // 更近的一次 join 可能拿到同一幂等租约；等它返回后再决定是否补偿离开。
          this.deferredLeaves.add(result.lease_id)
        } else if (result.lease_id !== this.leaseId) this.leave(result.lease_id)
        return
      }
      if (!isRoomSelf(result.self)) {
        this.leave(result.lease_id)
        throw new RoomRequestError(502, { message: '当前房间身份暂时无法确认，请重新加入。' })
      }
      const self = result.self
      if (self.account !== this.options.account || !result.snapshot.members.some(member =>
        member.account === self.account && member.user_id === self.user_id)) {
        this.leave(result.lease_id)
        this.terminal('expired', '登录身份已改变，请回小岛重新上岛。')
        return
      }
      this.leaseId = result.lease_id
      this.flushDeferredLeaves(this.leaseId)
      this.retryAttempt = 0
      this.wsRetryAttempt = 0
      this.heartbeatFailures = 0
      // REST join 已拿到服务端权威身份与完整快照，立刻进入 connected，告别 WS 握手卡顿。
      this.accept(result.snapshot, timing)
      this.scheduleHeartbeat(generation, HEARTBEAT_MS)
      this.openSocket(generation, this.leaseId, timing)
    } catch (error) {
      if (!this.current(generation)) return
      this.flushDeferredLeaves()
      this.handleError(error)
    }
  }

  private openSocket(generation: number, leaseId: string, joinTiming?: RoomTiming): void {
    if (!this.current(generation) || this.leaseId !== leaseId) return
    this.closeSocketOnly()
    let socket: RoomSocket
    try {
      socket = this.env.socket(this.env.socketUrl(leaseId))
    } catch {
      this.scheduleSocketRetry(generation, leaseId)
      return
    }
    this.socket = socket
    this.socketTimer = this.env.setTimeout(() => {
      if (this.current(generation) && this.socket === socket && !this.wsLive) {
        this.scheduleSocketRetry(generation, leaseId)
      }
    }, WS_CONNECT_TIMEOUT_MS)
    socket.onopen = () => {
      if (!this.current(generation) || this.socket !== socket) return
      // 等待首帧确认推送通畅
    }
    socket.onmessage = event => {
      if (!this.current(generation) || this.socket !== socket) return
      let snapshot: unknown
      try { snapshot = JSON.parse(String(event.data)) } catch {
        this.scheduleSocketRetry(generation, leaseId)
        return
      }
      if (snapshot && typeof snapshot === 'object') {
        const msg = snapshot as Record<string, unknown>
        if (msg.type === 'pos') {
          if (
            (msg.account === 'bear' || msg.account === 'her') &&
            typeof msg.x === 'number' && Number.isFinite(msg.x) &&
            typeof msg.y === 'number' && Number.isFinite(msg.y) &&
            typeof msg.facing === 'string' && VALID_FACINGS.has(msg.facing) &&
            typeof msg.moving === 'boolean'
          ) {
            const update: MemberPosUpdate = {
              account: msg.account,
              x: msg.x,
              y: msg.y,
              facing: msg.facing as MemberFacing,
              moving: msg.moving,
            }
            if (this.lastSnapshot) {
              const target = this.lastSnapshot.members.find(m => m.account === update.account)
              if (target) {
                target.x = update.x
                target.y = update.y
                target.facing = update.facing
                target.moving = update.moving
              }
            }
            this.options.onMemberPos?.(update)
          }
          return
        }
        if (msg.type === 'presence') {
          this.emitOnlineRooms(msg.online_rooms)
          return
        }
      }
      if (!this.options.isSnapshot(snapshot)) {
        this.scheduleSocketRetry(generation, leaseId)
        return
      }
      if (!snapshot.members.some(member => member.account === this.options.account)) {
        this.scheduleSocketRetry(generation, leaseId)
        return
      }
      const wasLive = this.wsLive
      this.wsLive = true
      this.wsRetryAttempt = 0
      if (this.socketTimer !== undefined) { this.env.clearTimeout(this.socketTimer); this.socketTimer = undefined }
      const rtt = joinTiming ? joinTiming.receivedMonoMs - (joinTiming.sentMonoMs ?? joinTiming.receivedMonoMs) : undefined
      this.accept(snapshot, { receivedMonoMs: this.env.now(), ...(rtt !== undefined ? { roundTripMs: rtt } : {}) })
      if (!wasLive && this.heartbeatIntervalMs !== HEARTBEAT_MS) {
        this.rescheduleHeartbeat(generation, HEARTBEAT_MS)
      }
    }
    socket.onclose = event => {
      if (!this.current(generation) || this.socket !== socket) return
      this.wsLive = false
      if (event.code === 4409) this.terminal('taken-over', '房间已在另一个页面打开。想回来时，可以重新加入。')
      else if (event.code === 4410) this.networkLost()
      else if (event.code === 4401) this.terminal('expired', '登录已过期，请回小岛重新登录。')
      else if (event.code === 4403) this.terminal('error', '当前连接无法进入房间，请重新打开小岛。')
      else this.scheduleSocketRetry(generation, leaseId)
    }
    socket.onerror = () => {
      if (!this.current(generation) || this.socket !== socket) return
      this.wsLive = false
      this.scheduleSocketRetry(generation, leaseId)
    }
  }

  private closeSocketOnly(): void {
    this.wsLive = false
    if (this.socketTimer !== undefined) { this.env.clearTimeout(this.socketTimer); this.socketTimer = undefined }
    if (this.socketRetryTimer !== undefined) { this.env.clearTimeout(this.socketRetryTimer); this.socketRetryTimer = undefined }
    if (this.socket) {
      this.socket.onopen = this.socket.onmessage = this.socket.onclose = this.socket.onerror = null
      this.socket.close(1000, 'reconnecting-ws')
      this.socket = undefined
    }
  }

  /** WS 瞬断时绝不把在线房间踢出画面：临时提高 HTTP 心跳频率兜底，并在后台静默重连 WS。 */
  private scheduleSocketRetry(generation: number, leaseId: string): void {
    if (!this.current(generation) || this.leaseId !== leaseId || !this.env.visible()) return
    this.closeSocketOnly()
    this.rescheduleHeartbeat(generation, FALLBACK_HEARTBEAT_MS)
    const delay = Math.min(8_000, 1_000 * 2 ** Math.min(this.wsRetryAttempt++, 3))
    this.socketRetryTimer = this.env.setTimeout(() => {
      this.socketRetryTimer = undefined
      if (this.current(generation) && this.leaseId === leaseId && this.env.visible()) {
        this.openSocket(generation, leaseId)
      }
    }, delay)
  }

  async command(path: string, body: Record<string, unknown>): Promise<boolean> {
    if (this.disposed || this.view.state !== 'connected' || this.view.pending || !this.leaseId) return false
    const generation = this.generation
    this.publish({ ...this.view, pending: true, message: undefined })
    try {
      const { data, timing } = await this.request(path, 'PUT', { ...body, lease_id: this.leaseId })
      if (!this.current(generation)) return false
      const snapshot = (data as { snapshot?: unknown }).snapshot
      if (!this.options.isSnapshot(snapshot)) throw new RoomRequestError(502, { message: '房间状态暂时无法确认。' })
      this.accept(snapshot, timing)
      return true
    } catch (error) {
      if (!this.current(generation)) return false
      if (error instanceof RoomRequestError && error.status === 409
        && this.options.isSnapshot(error.detail.snapshot)) {
        this.accept(error.detail.snapshot, { receivedMonoMs: this.env.now() })
        this.publish({ ...this.view, message: error.detail.message ?? '状态刚被调整，已同步最新状态。' })
      } else if (error instanceof RoomRequestError && error.status === 409 && error.detail.code !== 'lease_lost') {
        this.publish({ ...this.view, message: error.message })
      } else this.handleError(error)
      return false
    } finally {
      if (this.current(generation) && this.view.state === 'connected') this.publish({ ...this.view, pending: false })
    }
  }

  private accept(snapshot: S, timing: RoomTiming): boolean {
    const previous = this.lastSnapshot
    if (this.retiredEpochs.has(snapshot.epoch) || (previous?.epoch === snapshot.epoch
      && (snapshot.revision < previous.revision || this.options.version(snapshot) < this.options.version(previous)
        || (snapshot.revision === previous.revision && snapshot.server_now_ms < previous.server_now_ms)))) return false
    if (previous && previous.epoch !== snapshot.epoch) this.retiredEpochs.add(previous.epoch)
    this.lastSnapshot = snapshot
    if (snapshot.online_rooms) this.emitOnlineRooms(snapshot.online_rooms)
    this.publish({ state: 'connected', pending: this.view.pending, snapshot })
    this.options.onSnapshot(snapshot, timing)
    return true
  }

  private scheduleHeartbeat(generation: number, intervalMs: number): void {
    if (this.heartbeatTimer !== undefined) return
    this.heartbeatIntervalMs = intervalMs
    this.heartbeatTimer = this.env.setTimeout(() => {
      this.heartbeatTimer = undefined
      if (this.current(generation)) void this.heartbeat(generation)
    }, intervalMs)
  }

  private rescheduleHeartbeat(generation: number, intervalMs: number): void {
    if (this.heartbeatTimer !== undefined) {
      this.env.clearTimeout(this.heartbeatTimer)
      this.heartbeatTimer = undefined
    }
    this.scheduleHeartbeat(generation, intervalMs)
  }

  private async heartbeat(generation: number): Promise<void> {
    if (!this.leaseId || this.view.state !== 'connected') return
    try {
      const { data, timing } = await this.request('heartbeat', 'POST', { lease_id: this.leaseId })
      if (!this.current(generation)) return
      const snapshot = (data as { snapshot?: unknown }).snapshot
      if (!this.options.isSnapshot(snapshot)) throw new RoomRequestError(502, { message: '房间状态暂时无法确认。' })
      this.heartbeatFailures = 0
      this.accept(snapshot, timing)
      this.scheduleHeartbeat(generation, this.wsLive ? HEARTBEAT_MS : FALLBACK_HEARTBEAT_MS)
    } catch (error) {
      if (!this.current(generation)) return
      if (!(error instanceof RoomRequestError) && this.heartbeatFailures < 1) {
        // 单次公网心跳瞬断先静默重试一次，避免偶发丢包打断在线体验
        this.heartbeatFailures++
        this.scheduleHeartbeat(generation, 1_500)
        return
      }
      this.handleError(error)
    }
  }

  private async request(path: string, method: string, body: Record<string, unknown>): Promise<{ data: unknown; timing: RoomTiming }> {
    const controller = new AbortController()
    this.controllers.add(controller)
    const sentMonoMs = this.env.now()
    const timer = this.env.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    try {
      const response = await this.env.fetch(`${this.options.root}/${path}`, {
        method, credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: controller.signal,
      })
      const data: unknown = await response.json()
      if (!response.ok) {
        const detail = (data as { detail?: unknown })?.detail
        throw new RoomRequestError(response.status, detail && typeof detail === 'object'
          ? detail as { code?: string; reason?: string; message?: string; snapshot?: unknown }
          : { message: typeof detail === 'string' ? detail : undefined })
      }
      return { data, timing: { sentMonoMs, receivedMonoMs: this.env.now() } }
    } finally {
      this.env.clearTimeout(timer)
      this.controllers.delete(controller)
    }
  }

  private handleError(error: unknown): void {
    if (error instanceof RoomRequestError) {
      if (error.status === 401) {
        this.terminal('expired', error.detail.code === 'identity_changed' ? error.message : '登录已过期，请回小岛重新登录。')
        return
      }
      if (error.status === 409 && error.detail.code === 'lease_lost') {
        if (error.detail.reason === 'ended') { this.networkLost(); return }
        this.terminal('taken-over', error.detail.message ?? '你已在另一个窗口入座，可以重新加入。'); return
      }
      if (error.status >= 400 && error.status < 500) { this.terminal('error', error.message); return }
    }
    this.networkLost()
  }

  private networkLost(): void {
    this.invalidate(false)
    if (!this.env.visible()) { this.publish({ state: 'away', pending: false }); return }
    this.publish({ state: 'reconnecting', pending: false, message: '正在重新连接房间。' })
    const delay = Math.min(10_000, 500 * 2 ** Math.min(this.retryAttempt++, 5))
    this.retryTimer = this.env.setTimeout(() => {
      this.retryTimer = undefined
      if (!this.disposed && this.env.visible()) void this.connect(true)
    }, delay)
  }

  private terminal(state: 'taken-over' | 'expired' | 'error', message: string): void {
    this.invalidate(false)
    this.publish({ state, pending: false, message })
  }

  private visibility(visible: boolean): void {
    if (this.disposed) return
    if (!visible) { this.suspend(); return }
    if (this.view.state === 'away') void this.connect(true)
  }

  private suspend(): void {
    if (this.disposed || ['taken-over', 'expired', 'error'].includes(this.view.state)) return
    this.invalidate(true)
    this.publish({ state: 'away', pending: false, message: '回来时，会重新确认房间的位置。' })
  }

  private current(generation: number): boolean { return !this.disposed && generation === this.generation }

  private invalidate(release: boolean): void {
    ++this.generation
    for (const controller of this.controllers) controller.abort()
    this.controllers.clear()
    for (const timer of [this.retryTimer, this.heartbeatTimer, this.socketTimer, this.socketRetryTimer]) {
      if (timer !== undefined) this.env.clearTimeout(timer)
    }
    this.retryTimer = this.heartbeatTimer = this.socketTimer = this.socketRetryTimer = undefined
    this.wsLive = false
    this.heartbeatFailures = 0
    this.lastSentPos = null
    if (this.socket) {
      this.socket.onopen = this.socket.onmessage = this.socket.onclose = this.socket.onerror = null
      this.socket.close(1000, 'leaving')
      this.socket = undefined
    }
    const lease = this.leaseId
    this.leaseId = undefined
    if (release && lease) this.leave(lease)
    if (release) this.flushDeferredLeaves()
  }

  private flushDeferredLeaves(keep?: string): void {
    for (const lease of this.deferredLeaves) if (lease !== keep) this.leave(lease)
    this.deferredLeaves.clear()
  }

  private leave(lease: string): void {
    const request = this.env.fetch(`${this.options.root}/leave`, {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lease_id: lease }), keepalive: true,
    }).then(() => undefined).catch(() => { /* 页面关闭时失败的通知由 30 秒租约到期兜底。 */ })
    // 网络完全消失时不无限等待；超时后需显式新 ID，防止旧 leave 清掉幂等复用的 lease。
    const bounded = new Promise<void>(resolve => {
      const timer = this.env.setTimeout(() => { this.overdueLeaves.add(lease); resolve() }, REQUEST_TIMEOUT_MS)
      void request.finally(() => { this.env.clearTimeout(timer); this.overdueLeaves.delete(lease); resolve() })
    })
    this.cleanup = Promise.all([this.cleanup, bounded]).then(() => undefined)
  }
}
