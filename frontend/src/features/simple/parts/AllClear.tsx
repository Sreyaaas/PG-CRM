import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'

/** Nothing left to do on this job: its own picture, stamped with a green tick. */
export function AllClear({ topic, testId }: { topic: PicId; testId: string }) {
  return (
    <div data-testid={testId} className="flex flex-1 flex-col items-center justify-center gap-4">
      <div className="relative">
        <Pic id={topic} size="xl" />
        <span className="sm-arrive absolute -bottom-2 -right-3 rounded-full bg-[var(--sm-ok)] p-1">
          <Pic id="ok" size="sm" variant="disc" label="All done" />
        </span>
      </div>
    </div>
  )
}
