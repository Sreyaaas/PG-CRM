import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useSimpleMode, type SimpleLang, type SimpleTapMode } from './simpleMode'

const LANGS: { value: SimpleLang; label: string }[] = [
  { value: 'kn', label: 'ಕನ್ನಡ' },
  { value: 'hi', label: 'हिन्दी' },
  { value: 'ta', label: 'தமிழ்' },
  { value: 'te', label: 'తెలుగు' },
  { value: 'en', label: 'English' },
]

const TAP_MODES: { value: SimpleTapMode; label: string }[] = [
  { value: 'learning', label: 'Learning (2 taps)' },
  { value: 'confident', label: 'Confident (1 tap)' },
]

export function SimpleModeSettingsCard() {
  const { prefs, isSimpleMode, setPref } = useSimpleMode()

  return (
    <Card>
      <CardHeader title="Simple Mode" description="Picture-and-voice mode settings for this phone" />
      <CardBody className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13.5px] font-medium text-ink">Enable Simple Mode</p>
            <p className="text-[12px] text-muted">Big icons, voice guidance, and simple screens</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isSimpleMode}
            data-testid="settings-simple-mode"
            aria-label="Simple Mode"
            onClick={() => setPref('mode', isSimpleMode ? 'off' : 'on')}
            className={cn(
              'min-h-9 rounded-chip border px-3.5 text-[13px] font-semibold transition-colors',
              isSimpleMode ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface-2 text-ink',
            )}
          >
            {isSimpleMode ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13.5px] font-medium text-ink">Practice mode</p>
            <p className="text-[12px] text-muted">Use fake data; nothing is saved to the server</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.practice === 'on'}
            data-testid="settings-simple-practice"
            aria-label="Practice mode"
            onClick={() => setPref('practice', prefs.practice === 'on' ? 'off' : 'on')}
            className={cn(
              'min-h-9 rounded-chip border px-3.5 text-[13px] font-semibold transition-colors',
              prefs.practice === 'on'
                ? 'border-brand bg-brand text-on-brand'
                : 'border-line bg-surface-2 text-ink',
            )}
          >
            {prefs.practice === 'on' ? 'On' : 'Off'}
          </button>
        </div>

        <Field label="Helper phone (10 digits)" id="simple-helper-phone">
          <Input
            id="simple-helper-phone"
            data-testid="settings-simple-helper-phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            placeholder="9876543210"
            value={prefs.helperPhone}
            onChange={(e) => setPref('helperPhone', e.target.value)}
          />
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-[13.5px] font-medium text-ink">Tap mode</span>
          <div className="grid grid-cols-2 gap-1 rounded-control border border-line bg-surface-2 p-1">
            {TAP_MODES.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={prefs.tapMode === opt.value}
                onClick={() => setPref('tapMode', opt.value)}
                className={cn(
                  'min-h-9 rounded-[7px] px-2 text-[13px] font-medium transition-colors',
                  prefs.tapMode === opt.value ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-[13.5px] font-medium text-ink">Voice language</span>
          <div className="flex flex-wrap gap-1.5">
            {LANGS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={prefs.lang === opt.value}
                onClick={() => setPref('lang', opt.value)}
                className={cn(
                  'min-h-9 rounded-chip border px-3 text-[13px] font-medium transition-colors',
                  prefs.lang === opt.value
                    ? 'border-brand bg-brand-soft text-brand-ink'
                    : 'border-line bg-surface text-muted hover:text-ink',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </CardBody>
    </Card>
  )
}
