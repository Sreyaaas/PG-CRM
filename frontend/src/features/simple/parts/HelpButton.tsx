import { useState } from 'react'
import { Pic } from '../pics/Pic'
import { speak, speakText, stopSpeaking } from '../voice/speak'

export interface HelpButtonProps {
  job: string
  stepsText?: string
}

export function HelpButton({ job, stepsText }: HelpButtonProps) {
  const [videoOpen, setVideoOpen] = useState(false)

  const handleClick = async () => {
    const url = `/simple/videos/${job}.mp4`
    try {
      const res = await fetch(url, { method: 'HEAD' })
      const ct = res.headers.get('content-type') ?? ''
      if (res.ok && ct.includes('video')) {
        setVideoOpen(true)
        return
      }
    } catch {
      // fall through to spoken steps
    }
    if (stepsText) {
      await speakText(stepsText)
    } else {
      await speak('help')
    }
  }

  return (
    <>
      <button
        type="button"
        data-testid="simple-help-button"
        aria-label="Help"
        onClick={() => void handleClick()}
        className="flex min-h-16 min-w-16 items-center justify-center rounded-2xl border border-line bg-surface shadow-sm active:scale-95"
      >
        <Pic id="help" size="sm" />
      </button>

      {videoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="simple-help-video-dialog"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/85 p-4"
        >
          <video
            src={`/simple/videos/${job}.mp4`}
            controls
            autoPlay
            playsInline
            className="max-h-[70dvh] w-full max-w-sm rounded-2xl bg-black"
          />
          <button
            type="button"
            data-testid="simple-help-video-close"
            onClick={() => {
              stopSpeaking()
              setVideoOpen(false)
            }}
            className="flex min-h-16 min-w-32 items-center justify-center rounded-2xl bg-red-600 p-3 text-white"
          >
            <Pic id="cancel" size="md" />
          </button>
        </div>
      )}
    </>
  )
}
