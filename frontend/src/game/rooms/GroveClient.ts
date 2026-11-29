import { SharedRoomClient, type RoomClientOptions as SharedOptions } from './SharedRoomClient'
import { roomEntryFetch } from './entry'
import { isGroveSnapshot, type GroveSnapshot } from '../../grove/types'
import type { RoomPose } from '../../seaside/types'

export type GroveClientOptions = Omit<SharedOptions<GroveSnapshot>, 'root' | 'isSnapshot' | 'version'>

export class GroveClient extends SharedRoomClient<GroveSnapshot> {
  constructor(options: GroveClientOptions) {
    super({
      ...options,
      root: '/api/rooms/grove',
      isSnapshot: isGroveSnapshot,
      version: (s) => s.revision,
      environment: {
        ...options.environment,
        fetch: roomEntryFetch(options.environment?.fetch),
      },
    })
  }

  setPose(pose: RoomPose): Promise<boolean> {
    return this.command('pose', { pose })
  }
}
