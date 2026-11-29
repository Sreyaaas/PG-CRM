import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { APP_BUILD, checkForUpdate, type UpdateCheck } from '@/offline/appVersion'

const MESSAGES: Record<UpdateCheck, string> = {
  latest: "You're on the latest version.",
  downloading: 'A new version is downloading. "New version ready" appears in a few seconds.',
  offline: "Couldn't reach the server. Check your connection and try again.",
  unavailable: 'Updates are checked automatically in the installed app.',
}

/** Settings > App version: the running build and a manual check (installed iPhone apps have no reload). */
export function AppVersionCard({ installed }: { installed: boolean }) {
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<UpdateCheck | null>(null)
  return (
    <Card aria-label="App version">
      <CardHeader
        title="App version"
        description={`Build ${APP_BUILD}${installed ? ' · installed app' : ''}`}
      />
      <CardBody className="flex flex-col gap-2">
        <p className="text-[13.5px] text-muted">
          New versions arrive by themselves: tap Update now when it's offered, or it installs the next time you leave
          the app.
        </p>
        <div>
          <Button
            type="button"
            variant="secondary"
            disabled={checking}
            onClick={async () => {
              setChecking(true)
              setResult(await checkForUpdate())
              setChecking(false)
            }}
          >
            <RefreshCw className={checking ? 'size-4 animate-spin' : 'size-4'} aria-hidden="true" />
            {checking ? 'Checking…' : 'Check for updates'}
          </Button>
        </div>
        {result && (
          <p role="status" className="text-[13.5px] text-muted">
            {MESSAGES[result]}
          </p>
        )}
      </CardBody>
    </Card>
  )
}
