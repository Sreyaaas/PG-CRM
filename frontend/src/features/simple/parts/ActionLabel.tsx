import { cn } from '@/lib/utils'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText, type PhraseKey } from '../voice/phrases'

export interface ActionLabelProps {
  pic: PicId
  phrase: PhraseKey
  /** white: on a green or red button (white in light theme, dark in dark theme). ink: on a white button. own: the picture keeps its own colour (red cross...). */
  tone?: 'white' | 'ink' | 'own'
}

/** A button's picture with one or two words beside it, in the owner's language, so the picture is never a guess. */
export function ActionLabel({ pic, phrase, tone = 'ink' }: ActionLabelProps) {
  const { prefs } = useSimpleMode()
  return (
    <>
      <Pic
        id={pic}
        size="sm"
        variant="bare"
        className={cn('!size-6', tone === 'white' && '!text-[var(--sm-on-status)]', tone === 'ink' && '!text-ink')}
      />
      <span className={cn('whitespace-nowrap text-base font-semibold leading-tight', tone === 'white' ? 'text-[var(--sm-on-status)]' : 'text-ink')}>
        {getPhraseText(phrase, prefs.lang ?? 'en')}
      </span>
    </>
  )
}
