import { useEffect, useState } from 'react'
import { Bell, BellOff, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { useAuth } from '@/features/auth/AuthContext'
import { disablePush, enablePush, getPushState, sendTestPush, type EnableResult, type PushState } from './push'

const WHAT: Record<'owner' | 'caretaker', string> = {
  owner: 'Get a notification when a caretaker asks for a discount, even when the app is closed.',
  caretaker:
    'Get a notification when the owner approves or rejects your discount request, even when the app is closed.',
}

const PROBLEM: Partial<Record<EnableResult | PushState, string>> = {
  blocked: 'Notifications are blocked for NivasOS. Allow them in your phone settings, then come back here.',
  'install-first':
    'On iPhone, add NivasOS to your Home Screen first (Share › Add to Home Screen), then turn this on there.',
  unsupported: "This browser can't show notifications.",
  'not-configured': "Notifications aren't set up on the server yet.",
  failed: "Couldn't turn notifications on. Try again.",
}

/** Turn push notifications on or off for this device. `compact`: a one-line prompt shown only while it's off. */
export function NotificationsCard({ compact = false }: { compact?: boolean }) {
  const { membership } = useAuth()
  const orgId = membership?.org_id ?? ''
  const role = membership?.role === 'owner' ? 'owner' : 'caretaker'
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)

  useEffect(() => {
    let alive = true
    void getPushState().then((s) => {
      if (alive) setState(s)
    })
    return () => {
      alive = false
    }
  }, [])

  const turnOn = async () => {
    setBusy(true)
    setProblem(null)
    const r = await enablePush(orgId)
    setBusy(false)
    if (r === 'on') setState('on')
    else setProblem(PROBLEM[r] ?? null)
  }
  const turnOff = async () => {
    setBusy(true)
    await disablePush(orgId)
    setBusy(false)
    setState('off')
    setTestResult(null)
  }
  const sendTest = async () => {
    setBusy(true)
    setTestResult(null)
    setTestResult(await sendTestPush(orgId))
    setBusy(false)
  }

  if (state === null) return null
  if (compact) {
    if (state !== 'off') return null
    return (
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
        <span className="min-w-0 flex-1">Get told even when the app is closed.</span>
        <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void turnOn()}>
          <Bell aria-hidden="true" />
          Turn on notifications
        </Button>
        {problem && <p className="w-full text-[12.5px] text-danger-ink">{problem}</p>}
      </div>
    )
  }

  return (
    <Card aria-label="Notifications">
      <CardHeader title="Notifications" description={state === 'on' ? 'On for this device' : 'Off for this device'} />
      <CardBody className="flex flex-col gap-3">
        <p className="text-[14px] text-muted">{WHAT[role]}</p>
        {state === 'on' ? (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="brand" disabled={busy} onClick={() => void sendTest()}>
                <Send aria-hidden="true" />
                {busy ? 'Sending…' : 'Send a test notification'}
              </Button>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => void turnOff()}>
                <BellOff aria-hidden="true" />
                Turn off on this device
              </Button>
            </div>
            {testResult && (
              <p role="status" className={testResult.ok ? 'text-[13.5px] text-success-ink' : 'text-[13.5px] text-danger-ink'}>
                {testResult.message}
              </p>
            )}
          </div>
        ) : state === 'off' ? (
          <div>
            <Button type="button" variant="brand" disabled={busy} onClick={() => void turnOn()}>
              <Bell aria-hidden="true" />
              {busy ? 'Turning on…' : 'Turn on notifications'}
            </Button>
          </div>
        ) : (
          <p className="text-[13.5px] text-muted">{PROBLEM[state]}</p>
        )}
        {problem && <p className="text-[13.5px] text-danger-ink">{problem}</p>}
      </CardBody>
    </Card>
  )
}
