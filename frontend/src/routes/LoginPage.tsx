import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ApiError, apiClient } from '@/api/client'
import { useToast } from '@/components/Toast'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Notice } from '@/components/ui/misc'
import { useAuth } from '@/features/auth/AuthContext'
import { getSelectedMembership } from '@/features/auth/session'
import { useHealthQuery } from '@/features/health/useHealthQuery'
import { AuthLayout } from './AuthLayout'

const loginSchema = z.object({
  phone: z
    .string()
    .regex(/^[6-9][0-9]{9}$/, 'Enter a valid 10-digit Indian mobile number starting with 6–9'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

type LoginFormValues = z.infer<typeof loginSchema>

/** After the password: the authenticator code, or a recovery code when the phone is lost. */
type LockStep = null | 'code' | 'recovery'

const CODE_RE = /^[0-9]{6}$/

export function LoginPage() {
  const { session, membership, loginWithToken } = useAuth()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [formError, setFormError] = useState<string | null>(null)
  const [lockStep, setLockStep] = useState<LockStep>(null)
  const [lockCode, setLockCode] = useState('')
  const [lockError, setLockError] = useState<string | null>(null)
  const { data: healthData } = useHealthQuery()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: '', password: '' },
  })

  const loginMutation = useMutation({
    mutationFn: async (values: LoginFormValues) => {
      const code = lockCode.replace(/\s+/g, '')
      const { data } = await apiClient.POST('/api/v1/auth/login', {
        body: {
          ...values,
          totp_code: lockStep === 'code' ? code : null,
          recovery_code: lockStep === 'recovery' ? lockCode.trim() : null,
        },
      })
      if (!data) {
        throw new Error('Empty login response')
      }
      return data
    },
    onSuccess: (data) => {
      setFormError(null)
      if (lockStep === 'recovery') {
        showToast('Signed in. The authenticator lock is now off: set it up again in Settings.', 'success')
      }
      const next = loginWithToken(data)
      const selected = getSelectedMembership(next)
      if (!selected && next.me.memberships.length > 1) {
        navigate('/select-org', { replace: true })
        return
      }
      if (selected?.role === 'owner') {
        navigate('/owner', { replace: true })
      } else if (selected?.role === 'caretaker') {
        navigate('/caretaker', { replace: true })
      } else {
        navigate('/select-org', { replace: true })
      }
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'totp_required') {
        setFormError(null)
        setLockError(null)
        setLockStep((step) => step ?? 'code')
        return
      }
      if (err instanceof ApiError && err.code === 'totp_invalid') {
        setLockError(err.message)
        setLockCode('')
        return
      }
      const msg = err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.'
      setFormError(msg)
      showToast(msg, 'error')
    },
  })

  if (session) {
    if (!membership) {
      return <Navigate to="/select-org" replace />
    }
    return <Navigate to={membership.role === 'owner' ? '/owner' : '/caretaker'} replace />
  }

  return (
    <AuthLayout
      title={['Sign in to', 'NivasOS']}
      description="For PG owners and caretakers."
      footer={
        <>
          New PG owner?{' '}
          <Link to="/signup" className="inline-flex min-h-11 items-center font-semibold text-[#0A0A0A] underline underline-offset-4">
            Create organization
          </Link>
          {healthData && (
            <span data-testid="api-status" className="mt-2 block text-[12px] text-subtle">
              API: {healthData.status ?? 'ok'}
            </span>
          )}
        </>
      }
    >
      {formError && (
        <Notice role="alert" className="mb-5">
          {formError}
        </Notice>
      )}

      {lockStep && (
        <form
          aria-label="Authenticator code"
          noValidate
          className="flex flex-col gap-4"
          onSubmit={handleSubmit((values) => {
            const code = lockCode.replace(/\s+/g, '')
            if (lockStep === 'code' && !CODE_RE.test(code)) {
              setLockError('Enter the 6-digit code from your authenticator app.')
              return
            }
            if (lockStep === 'recovery' && lockCode.replace(/[^0-9a-z]/gi, '').length !== 10) {
              setLockError('Enter one of your recovery codes, like ABCDE-FGHJK.')
              return
            }
            setLockError(null)
            loginMutation.mutate(values)
          })}
        >
          <Notice tone="info">
            {lockStep === 'code'
              ? 'This account is locked with an authenticator app. Open the app and type the 6-digit code for NivasOS.'
              : 'Lost your phone? Type one of the recovery codes you wrote down. It signs you in once and turns the lock off.'}
          </Notice>
          {lockStep === 'code' ? (
            <Field id="login-totp" label="6-digit code" error={lockError ?? undefined}>
              <Input
                id="login-totp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                enterKeyHint="go"
                maxLength={7}
                autoFocus
                placeholder="123456"
                aria-invalid={lockError ? true : undefined}
                className="text-center text-[22px] tracking-[0.3em] tabular-nums"
                value={lockCode}
                onChange={(e) => setLockCode(e.target.value)}
              />
            </Field>
          ) : (
            <Field id="login-recovery" label="Recovery code" error={lockError ?? undefined}>
              <Input
                id="login-recovery"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                enterKeyHint="go"
                maxLength={20}
                autoFocus
                placeholder="ABCDE-FGHJK"
                aria-invalid={lockError ? true : undefined}
                className="uppercase tracking-wider"
                value={lockCode}
                onChange={(e) => setLockCode(e.target.value)}
              />
            </Field>
          )}
          <Button
            type="submit"
            size="lg"
            block
            disabled={loginMutation.isPending}
            className="rounded-full bg-[#0A0A0A] text-white hover:bg-[#27272A]"
          >
            {loginMutation.isPending ? 'Checking…' : 'Unlock and sign in'}
          </Button>
          <div className="flex flex-wrap justify-between gap-2 text-[13.5px]">
            <button
              type="button"
              className="min-h-11 font-semibold text-ink underline underline-offset-4"
              onClick={() => {
                setLockStep(lockStep === 'code' ? 'recovery' : 'code')
                setLockCode('')
                setLockError(null)
              }}
            >
              {lockStep === 'code' ? 'Lost your phone? Use a recovery code' : 'Use the app code instead'}
            </button>
            <button
              type="button"
              className="min-h-11 text-muted underline underline-offset-4"
              onClick={() => {
                setLockStep(null)
                setLockCode('')
                setLockError(null)
              }}
            >
              Back
            </button>
          </div>
        </form>
      )}

      <form
        hidden={lockStep !== null}
        onSubmit={handleSubmit((values) => loginMutation.mutate(values))}
        className={lockStep ? 'hidden' : 'flex flex-col gap-4'}
        noValidate
      >
        <Field id="login-phone" label="Mobile number" error={errors.phone?.message}>
          <Input
            id="login-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            enterKeyHint="next"
            maxLength={10}
            placeholder="9876543210"
            aria-invalid={errors.phone ? true : undefined}
            className="tabular-nums"
            {...register('phone')}
          />
        </Field>

        <Field id="login-password" label="Password" error={errors.password?.message}>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            enterKeyHint="go"
            aria-invalid={errors.password ? true : undefined}
            {...register('password')}
          />
        </Field>

        <Button
          type="submit"
          size="lg"
          block
          disabled={loginMutation.isPending}
          className="mt-2 rounded-full bg-[#0A0A0A] text-white hover:bg-[#27272A]"
        >
          {loginMutation.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthLayout>
  )
}
