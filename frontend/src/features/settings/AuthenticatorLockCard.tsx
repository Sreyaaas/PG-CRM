import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Lock, ShieldCheck } from 'lucide-react'
import QRCode from 'qrcode'
import { ApiError, apiClient } from '@/api/client'
import type { components } from '@/api/schema'
import { DateText } from '@/components/DateText'
import { useToast } from '@/components/Toast'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { LoadingRows, Notice } from '@/components/ui/misc'

type TotpSetup = components['schemas']['TotpSetup']

const STATUS_KEY = ['auth', 'totp'] as const
const CODE_RE = /^[0-9]{6}$/

function errorText(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback
}

function CodeInput({
  id,
  value,
  error,
  onChange,
}: {
  id: string
  value: string
  error: string | null
  onChange: (value: string) => void
}) {
  return (
    <Field id={id} label="6-digit code from the app" error={error ?? undefined}>
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        placeholder="123456"
        aria-invalid={error ? true : undefined}
        className="max-w-48 text-center text-[20px] tracking-[0.3em] tabular-nums"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  )
}

/**
 * Lock the account with an authenticator app (Google Authenticator, Microsoft Authenticator, ...). Once on, signing
 * in needs the password and the app's code. Recovery codes, shown once, sign in without the phone and turn it off.
 */
export function AuthenticatorLockCard() {
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const status = useQuery({
    queryKey: STATUS_KEY,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/auth/totp')
      if (!data) throw new Error('Empty response')
      return data
    },
  })

  const [setup, setSetup] = useState<TotpSetup | null>(null)
  const [qr, setQr] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
  const [turningOff, setTurningOff] = useState(false)

  useEffect(() => {
    if (!setup) return
    let live = true
    QRCode.toDataURL(setup.otpauth_url, { errorCorrectionLevel: 'M', margin: 2, width: 512 })
      .then((url) => live && setQr(url))
      .catch(() => live && setQr(null))
    return () => {
      live = false
    }
  }, [setup])

  function resetForm() {
    setCode('')
    setCodeError(null)
  }

  const begin = useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.POST('/api/v1/auth/totp/setup')
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: (data) => {
      resetForm()
      setSetup(data)
    },
    onError: (err) => showToast(errorText(err, 'Unable to start the setup.'), 'error'),
  })

  const enable = useMutation({
    mutationFn: async (value: string) => {
      const { data } = await apiClient.POST('/api/v1/auth/totp/enable', { body: { code: value } })
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: (data) => {
      resetForm()
      setSetup(null)
      setQr(null)
      setRecoveryCodes(data.recovery_codes)
      void queryClient.invalidateQueries({ queryKey: STATUS_KEY })
    },
    onError: (err) => {
      setCode('')
      setCodeError(errorText(err, 'That code does not match. Try again.'))
    },
  })

  const disable = useMutation({
    mutationFn: async (value: string) => {
      await apiClient.POST('/api/v1/auth/totp/disable', { body: { code: value } })
    },
    onSuccess: () => {
      resetForm()
      setTurningOff(false)
      showToast('Authenticator lock turned off', 'success')
      void queryClient.invalidateQueries({ queryKey: STATUS_KEY })
    },
    onError: (err) => {
      setCode('')
      setCodeError(errorText(err, 'That code does not match. Try again.'))
    },
  })

  function submitCode(event: FormEvent, action: (value: string) => void) {
    event.preventDefault()
    const value = code.replace(/\s+/g, '')
    if (!CODE_RE.test(value)) {
      setCodeError('Enter the 6-digit code from the app.')
      return
    }
    setCodeError(null)
    action(value)
  }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text)
      showToast(`${what} copied`, 'success')
    } catch {
      showToast('Copy failed. Write it down instead.', 'error')
    }
  }

  const enabled = status.data?.enabled ?? false

  return (
    <Card aria-label="Authenticator lock">
      <CardHeader
        title="Authenticator lock"
        description={enabled ? 'On: sign-in needs the app code' : 'Off: password only'}
        action={enabled ? <ShieldCheck aria-hidden="true" className="size-5 text-success-ink" /> : undefined}
      />
      <CardBody className="flex flex-col gap-4">
        {status.isLoading && <LoadingRows label="Checking the lock" rows={1} />}
        {status.isError && <Notice role="alert">Unable to check the authenticator lock.</Notice>}

        {recoveryCodes && (
          <section aria-label="Recovery codes" className="flex flex-col gap-3">
            <Notice tone="warning">
              Write these 8 recovery codes on paper and keep them safe. Each one signs you in once if you lose your
              phone, and turns the lock off. They are shown only now.
            </Notice>
            <ol className="grid grid-cols-2 gap-2 font-mono text-[15px] tabular-nums">
              {recoveryCodes.map((c) => (
                <li key={c} className="rounded-control border border-line bg-surface-2 px-3 py-2 text-center">
                  {c}
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={() => void copy(recoveryCodes.join('\n'), 'Codes')}>
                <Copy aria-hidden="true" />
                Copy codes
              </Button>
              <Button type="button" variant="brand" onClick={() => setRecoveryCodes(null)}>
                I have written them down
              </Button>
            </div>
          </section>
        )}

        {status.data && !enabled && !setup && !recoveryCodes && (
          <>
            <p className="text-[14px] text-muted">
              Nobody can open this account without the code from your phone, even if they know the password. If
              you lose the phone, a recovery code is the only way back in.
            </p>
            <div>
              <Button type="button" variant="brand" disabled={begin.isPending} onClick={() => begin.mutate()}>
                <Lock aria-hidden="true" />
                {begin.isPending ? 'Starting…' : 'Set up authenticator lock'}
              </Button>
            </div>
          </>
        )}

        {setup && (
          <form className="flex flex-col gap-4" onSubmit={(e) => submitCode(e, (v) => enable.mutate(v))} noValidate>
            <ol className="flex list-decimal flex-col gap-1 pl-5 text-[14px] text-ink">
              <li>Install Google Authenticator or Microsoft Authenticator on your phone.</li>
              <li>In the app, tap + and scan this QR code.</li>
              <li>Type the 6-digit code the app shows.</li>
            </ol>
            {qr ? (
              <img src={qr} alt="QR code for the authenticator app" className="size-48 rounded-control border border-line" />
            ) : (
              <LoadingRows label="Drawing the QR code" rows={1} />
            )}
            <div className="flex flex-col gap-1">
              <span className="text-[12.5px] text-muted">Can&apos;t scan? Type this key into the app:</span>
              <div className="flex flex-wrap items-center gap-2">
                <code className="break-all rounded-control bg-surface-2 px-2 py-1 text-[13px]" data-testid="totp-secret">
                  {setup.secret}
                </code>
                <Button type="button" size="sm" variant="secondary" onClick={() => void copy(setup.secret, 'Key')}>
                  <Copy aria-hidden="true" />
                  Copy
                </Button>
              </div>
            </div>
            <CodeInput id="totp-enable-code" value={code} error={codeError} onChange={setCode} />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="brand" disabled={enable.isPending}>
                {enable.isPending ? 'Checking…' : 'Turn on lock'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setSetup(null)
                  setQr(null)
                  resetForm()
                }}
              >
                Cancel
              </Button>
            </div>
            <p className="text-[12.5px] text-muted">Turning it on signs out every other phone using this account.</p>
          </form>
        )}

        {status.data && enabled && !recoveryCodes && (
          <>
            <p className="text-[14px] text-muted">
              On since {status.data.enabled_at ? <DateText value={status.data.enabled_at} /> : '—'}.{' '}
              {status.data.recovery_codes_left} of 8 recovery codes left.
            </p>
            {!turningOff ? (
              <div>
                <Button type="button" variant="secondary" onClick={() => setTurningOff(true)}>
                  Turn off lock
                </Button>
              </div>
            ) : (
              <form
                className="flex flex-col gap-3"
                onSubmit={(e) => submitCode(e, (v) => disable.mutate(v))}
                noValidate
              >
                <CodeInput id="totp-disable-code" value={code} error={codeError} onChange={setCode} />
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" variant="danger" disabled={disable.isPending}>
                    {disable.isPending ? 'Checking…' : 'Turn off'}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setTurningOff(false)
                      resetForm()
                    }}
                  >
                    Keep it on
                  </Button>
                </div>
              </form>
            )}
          </>
        )}
      </CardBody>
    </Card>
  )
}
