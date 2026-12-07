import { vi } from 'vitest'

/** A line the fake player played: the MP3 it was given, and a way to end it as the phone would. */
export interface FakePlay {
  bytes: () => Promise<number[]>
  end: () => void
}

/** jsdom's Blob has no arrayBuffer(). */
function readBytes(blob: Blob): Promise<number[]> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve([...new Uint8Array(r.result as ArrayBuffer)])
    r.onerror = () => reject(r.error)
    r.readAsArrayBuffer(blob)
  })
}

/**
 * Stands in for the phone's <audio> player (jsdom cannot play sound). Returns the recorded lines it was asked to play,
 * in order; the silent sound that starts the player inside a tap is not counted.
 */
export function installFakeAudio(): FakePlay[] {
  const plays: FakePlay[] = []
  const blobs = new Map<string, Blob>()
  let n = 0
  URL.createObjectURL = (b: Blob | MediaSource) => {
    const url = `blob:test/${++n}`
    blobs.set(url, b as Blob)
    return url
  }
  URL.revokeObjectURL = () => undefined

  class FakeAudio {
    src = ''
    onended: (() => void) | null = null
    onerror: (() => void) | null = null
    canPlayType() {
      return 'maybe'
    }
    pause = vi.fn()
    play = vi.fn(() => {
      const blob = blobs.get(this.src)
      if (blob?.type === 'audio/mpeg') {
        plays.push({
          bytes: () => readBytes(blob),
          end: () => this.onended?.(),
        })
      }
      return Promise.resolve()
    })
  }
  vi.stubGlobal('Audio', FakeAudio)
  return plays
}
