import { useEffect } from 'react'
import { Pic } from '../pics/Pic'
import { speak } from '../voice/speak'
import { ActionLabel } from './ActionLabel'
import { ACTION_BTN } from './actionButton'
import { cn } from '@/lib/utils'

/** "Leave Simple Mode?" in pictures: green tick leaves, red cross stays. Spoken when it opens. */
export function ExitConfirm({ onExit, onStay }: { onExit: () => void; onStay: () => void }) {
  useEffect(() => {
    void speak('exit-simple')
  }, [])

  return (
    <div data-testid="simple-exit-confirm" className="sm-sheet flex flex-1 flex-col items-center justify-center gap-6 p-4">
      <Pic id="exit" size="lg" />
      <div className="grid w-full max-w-xs grid-cols-2 gap-3">
        <button
          type="button"
          data-testid="simple-exit-yes"
          aria-label="Yes, leave Simple Mode"
          onClick={onExit}
          className={cn(ACTION_BTN, '!border-transparent bg-[var(--sm-ok)] px-4')}
        >
          <ActionLabel pic="ok" phrase="yes" tone="white" />
        </button>
        <button
          type="button"
          data-testid="simple-exit-no"
          aria-label="No, stay in Simple Mode"
          onClick={onStay}
          className={cn(ACTION_BTN, 'bg-surface px-4')}
        >
          <ActionLabel pic="cancel" phrase="no" tone="own" />
        </button>
      </div>
    </div>
  )
}
