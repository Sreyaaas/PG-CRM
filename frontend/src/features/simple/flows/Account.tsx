import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import QRCode from 'qrcode'
import { apiClient } from '@/api/client'
import type { components } from '@/api/schema'
import { useAuth } from '@/features/auth/AuthContext'
import {
  disablePush,
  enablePush,
  getPushState,
  type PushState,
} from '@/features/notifications/push'
import { useOrgId } from '@/features/properties/api'
import { getErrorMessage } from '@/features/residents/api'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { NumberPad } from '../parts/NumberPad'
import { setupInputClass } from '../parts/setupInput'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { useSimpleMode } from '../simpleMode'
import { LANG_OPTIONS } from '../voice/languages'
import { getPhraseText, type PhraseKey } from '../voice/phrases'

type Organization = components['schemas']['Organization']
type MessageLang = Organization['whatsapp_language']
type TotpSetup = components['schemas']['TotpSetup']

type TextField = 'my-name' | 'business-name' | 'gstin' | 'receipt-footer'
type View =
  | { kind: 'main' }
  | { kind: 'text'; field: TextField }
  | { kind: 'message-language' }
  | { kind: 'password' }
  | { kind: 'lock-setup'; setup: TotpSetup }
  | { kind: 'lock-codes'; codes: string[] }
  | { kind: 'lock-off' }

const TEXT: Record<TextField, { pic: PicId; max: number; long?: boolean }> = {
  'my-name': { pic: 'account', max: 120 },
  'business-name': { pic: 'building', max: 120 },
  gstin: { pic: 'details', max: 15 },
  'receipt-footer': { pic: 'details', max: 300, long: true },
}

// 15 characters: state code, PAN, entity number, Z, check digit.
const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
const TOTP_KEY = ['auth', 'totp'] as const

/**
 * The person's own account: their name, and for the owner the business details on receipts and messages (name, GST
 * number, the WhatsApp message language, the receipt's last line). Then safety: a new password, the authenticator
 * lock (scan the QR in the authenticator app, type its 6 digits, keep the recovery codes), phone alerts, and signing
 * out on every phone. Practice mode changes only the names, on this screen.
 */
export function Account() {
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const { session, membership, logout, updateMe } = useAuth()
  const orgId = useOrgId()
  const queryClient = useQueryClient()
  const isOwner = membership?.role === 'owner'
  const live = !isPractice

  const orgQuery = useQuery({
    queryKey: ['organization', orgId],
    enabled: live && isOwner && Boolean(orgId),
    retry: false,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/organization', {
        params: { header: { 'x-org-id': orgId } },
      })
      if (!data) throw new Error('Empty response')
      return data
    },
  })
  const totpQuery = useQuery({
    queryKey: TOTP_KEY,
    enabled: live,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/auth/totp')
      if (!data) throw new Error('Empty response')
      return data
    },
  })

  const [view, setView] = useState<View>({ kind: 'main' })
  const [draft, setDraft] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [code, setCode] = useState('')
  const [qr, setQr] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [push, setPush] = useState<PushState | null>(null)
  const [practice, setPractice] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!live) return
    let on = true
    void getPushState()
      .then((s) => on && setPush(s))
      .catch(() => on && setPush('unsupported'))
    return () => {
      on = false
    }
  }, [live])

  // The QR the authenticator app scans, drawn when setup starts.
  const setupUrl = view.kind === 'lock-setup' ? view.setup.otpauth_url : null
  useEffect(() => {
    if (!setupUrl) return
    let on = true
    QRCode.toDataURL(setupUrl, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 512,
    })
      .then((url) => on && setQr(url))
      .catch(() => on && setQr(null))
    return () => {
      on = false
    }
  }, [setupUrl])

  const org = orgQuery.data
  const values: Record<TextField, string> = {
    'my-name': practice['my-name'] ?? session?.me.full_name ?? '',
    'business-name':
      practice['business-name'] ??
      org?.name ??
      membership?.organization_name ??
      '',
    gstin: practice.gstin ?? org?.gstin ?? '',
    'receipt-footer': practice['receipt-footer'] ?? org?.receipt_footer ?? '',
  }
  const messageLang = (practice['message-language'] ??
    org?.whatsapp_language ??
    'en') as MessageLang

  const refreshMe = async () => {
    const { data } = await apiClient.GET('/api/v1/me')
    if (data) updateMe(data)
  }

  const saveText = useMutation({
    mutationFn: async ({
      field,
      value,
    }: {
      field: TextField
      value: string
    }) => {
      if (field === 'my-name') {
        const { data } = await apiClient.PATCH('/api/v1/me', {
          body: { full_name: value },
        })
        if (data) updateMe(data)
        return
      }
      const body =
        field === 'business-name'
          ? { name: value }
          : field === 'gstin'
            ? { gstin: value || null }
            : { receipt_footer: value || null }
      await apiClient.PATCH('/api/v1/organization', {
        params: { header: { 'x-org-id': orgId } },
        body,
      })
      void queryClient.invalidateQueries({ queryKey: ['organization', orgId] })
      if (field === 'business-name') await refreshMe()
    },
  })
  const saveLang = useMutation({
    mutationFn: async (l: MessageLang) => {
      await apiClient.PATCH('/api/v1/organization', {
        params: { header: { 'x-org-id': orgId } },
        body: { whatsapp_language: l },
      })
      void queryClient.invalidateQueries({ queryKey: ['organization', orgId] })
    },
  })
  const changePassword = useMutation({
    mutationFn: async (body: {
      current_password: string
      new_password: string
    }) => {
      await apiClient.POST('/api/v1/auth/change-password', { body })
    },
  })
  const signOutAll = useMutation({
    mutationFn: async () => {
      await apiClient.POST('/api/v1/auth/logout-all')
    },
    onSuccess: () => logout(),
  })
  const lockBegin = useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.POST('/api/v1/auth/totp/setup')
      if (!data) throw new Error('Empty response')
      return data
    },
  })
  const lockOn = useMutation({
    mutationFn: async (value: string) => {
      const { data } = await apiClient.POST('/api/v1/auth/totp/enable', {
        body: { code: value },
      })
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: TOTP_KEY }),
  })
  const lockOff = useMutation({
    mutationFn: async (value: string) => {
      await apiClient.POST('/api/v1/auth/totp/disable', {
        body: { code: value },
      })
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: TOTP_KEY }),
  })
  const busy =
    saveText.isPending ||
    saveLang.isPending ||
    changePassword.isPending ||
    signOutAll.isPending ||
    lockBegin.isPending ||
    lockOn.isPending ||
    lockOff.isPending

  const go = (next: View) => {
    setError(null)
    setCode('')
    setView(next)
  }
  const attempt = async (fn: () => Promise<unknown>, fallback: string) => {
    setError(null)
    try {
      await fn()
      return true
    } catch (err) {
      setError(getErrorMessage(err, fallback))
      return false
    }
  }

  const errorLine = error && (
    <p
      data-testid="account-error"
      className="text-center text-base font-bold text-[var(--sm-cancel)]"
    >
      {error}
    </p>
  )
  const backBtn = (
    <button
      type="button"
      data-testid="account-back"
      onClick={() => go({ kind: 'main' })}
      className={cn(PAGER_BTN, 'shrink-0 self-start')}
    >
      <ActionLabel pic="back" phrase="back" />
    </button>
  )
  const saveBtn = (
    testId: string,
    disabled: boolean,
    onClick: () => void,
    phrase: PhraseKey = 'save',
  ) => (
    <button
      type="button"
      data-testid={testId}
      disabled={disabled || busy}
      onClick={onClick}
      className={cn(
        ACTION_BTN,
        'w-full max-w-xs shrink-0 !border-transparent bg-[var(--sm-ok)]',
      )}
    >
      <ActionLabel pic="ok" phrase={phrase} tone="white" />
    </button>
  )
  const heading = (pic: PicId, phrase: PhraseKey) => (
    <span className="flex shrink-0 items-center gap-2">
      <Pic id={pic} size="sm" />
      <span className="text-lg font-semibold text-ink">
        {getPhraseText(phrase, lang)}
      </span>
    </span>
  )
  const codePad = (testId: string) => (
    <>
      <span
        data-testid={`${testId}-value`}
        className="sm-tabular min-h-10 text-4xl font-bold tracking-[0.3em] text-ink"
      >
        {code || '······'}
      </span>
      <NumberPad
        value={code}
        onChange={setCode}
        maxLength={6}
        testIdPrefix="code-pad"
      />
    </>
  )

  if (view.kind === 'text') {
    const field = view.field
    const value = field === 'gstin' ? draft.trim().toUpperCase() : draft.trim()
    const required = field === 'my-name' || field === 'business-name'
    const invalid =
      (required && value.length < 2) ||
      (field === 'gstin' && value !== '' && !GSTIN.test(value))
    const inputProps = {
      'data-testid': 'account-text',
      'aria-label': getPhraseText(field, 'en'),
      autoFocus: true,
      maxLength: TEXT[field].max,
      value: draft,
    }
    return (
      <div
        data-testid="account-text-step"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        {heading(TEXT[field].pic, field)}
        {TEXT[field].long ? (
          <textarea
            {...inputProps}
            rows={4}
            onChange={(e) => setDraft(e.target.value)}
            className={cn(setupInputClass, 'text-left text-lg')}
          />
        ) : (
          <input
            {...inputProps}
            onChange={(e) =>
              setDraft(
                field === 'gstin'
                  ? e.target.value.toUpperCase()
                  : e.target.value,
              )
            }
            className={setupInputClass}
          />
        )}
        {errorLine}
        {saveBtn('account-save', invalid, async () => {
          if (isPractice) {
            setPractice((p) => ({ ...p, [field]: value }))
            return go({ kind: 'main' })
          }
          if (
            await attempt(
              () => saveText.mutateAsync({ field, value }),
              'Could not save',
            )
          )
            go({ kind: 'main' })
        })}
        {backBtn}
      </div>
    )
  }

  if (view.kind === 'message-language') {
    return (
      <div
        data-testid="account-language"
        className="flex flex-1 flex-col items-center justify-center gap-3"
      >
        {heading('whatsapp', 'message-language')}
        <div className="flex w-full max-w-xs flex-col gap-3" role="group">
          {LANG_OPTIONS.map((o) => (
            <button
              key={o.lang}
              type="button"
              data-testid={`account-lang-${o.lang}`}
              aria-pressed={messageLang === o.lang}
              disabled={busy}
              onClick={async () => {
                if (isPractice) {
                  setPractice((p) => ({ ...p, 'message-language': o.lang }))
                  return go({ kind: 'main' })
                }
                if (
                  await attempt(
                    () => saveLang.mutateAsync(o.lang),
                    'Could not save',
                  )
                )
                  go({ kind: 'main' })
              }}
              className={cn(
                'sm-press flex min-h-14 items-center justify-center rounded-card border-2 bg-surface text-xl font-bold text-ink',
                messageLang === o.lang
                  ? 'border-[var(--sm-ok)]'
                  : 'border-transparent',
              )}
            >
              {o.native}
            </button>
          ))}
        </div>
        {errorLine}
        {backBtn}
      </div>
    )
  }

  if (view.kind === 'password') {
    return (
      <div
        data-testid="account-password"
        className="flex flex-1 flex-col items-center justify-center gap-3"
      >
        {heading('change-password', 'change-password')}
        <span className="text-base font-semibold text-muted">
          {getPhraseText('old-password', lang)}
        </span>
        <input
          type="password"
          data-testid="account-old-password"
          aria-label="Old password"
          autoComplete="current-password"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className={setupInputClass}
        />
        <span className="text-base font-semibold text-muted">
          {getPhraseText('new-password', lang)}
        </span>
        <input
          type="password"
          data-testid="account-new-password"
          aria-label="New password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className={setupInputClass}
        />
        {errorLine}
        {saveBtn(
          'account-password-save',
          draft.length === 0 || newPassword.length < 8,
          async () => {
            if (
              await attempt(
                () =>
                  changePassword.mutateAsync({
                    current_password: draft,
                    new_password: newPassword,
                  }),
                'Could not change the password',
              )
            )
              go({ kind: 'main' })
          },
        )}
        {backBtn}
      </div>
    )
  }

  if (view.kind === 'lock-setup') {
    return (
      <div
        data-testid="account-lock-setup"
        className="-mx-1 flex min-h-0 flex-1 flex-col items-center justify-between gap-2 overflow-y-auto px-1 py-1"
      >
        {qr ? (
          <img
            data-testid="account-lock-qr"
            src={qr}
            alt="Scan with the authenticator app"
            className="size-40 shrink-0 rounded-card bg-white p-1"
          />
        ) : (
          <div className="size-40 shrink-0" />
        )}
        <span
          data-testid="account-lock-secret"
          className="sm-tabular shrink-0 break-all text-center text-sm font-semibold text-muted"
        >
          {view.setup.secret}
        </span>
        <span className="shrink-0 text-base font-semibold text-ink">
          {getPhraseText('enter-code', lang)}
        </span>
        {codePad('account-lock-code')}
        {errorLine}
        {saveBtn('account-lock-on', code.length !== 6, async () => {
          setError(null)
          try {
            const res = await lockOn.mutateAsync(code)
            go({ kind: 'lock-codes', codes: res.recovery_codes })
          } catch (err) {
            setCode('')
            setError(getErrorMessage(err, 'That code does not match'))
          }
        })}
        {backBtn}
      </div>
    )
  }

  if (view.kind === 'lock-codes') {
    return (
      <div
        data-testid="account-lock-codes"
        className="-mx-1 flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto px-1 py-1"
      >
        {heading('app-lock', 'recovery-codes')}
        <ul className="grid w-full max-w-xs shrink-0 grid-cols-2 gap-2">
          {view.codes.map((c) => (
            <li
              key={c}
              className="sm-tabular rounded-card bg-surface px-2 py-2 text-center text-base font-bold text-ink"
            >
              {c}
            </li>
          ))}
        </ul>
        {saveBtn(
          'account-lock-done',
          false,
          () => go({ kind: 'main' }),
          'next',
        )}
      </div>
    )
  }

  if (view.kind === 'lock-off') {
    return (
      <div
        data-testid="account-lock-off"
        className="flex flex-1 flex-col items-center justify-between gap-2"
      >
        {heading('app-lock', 'enter-code')}
        {codePad('account-lock-off-code')}
        {errorLine}
        {saveBtn(
          'account-lock-off-save',
          code.length !== 6,
          async () => {
            setError(null)
            try {
              await lockOff.mutateAsync(code)
              go({ kind: 'main' })
            } catch (err) {
              setCode('')
              setError(getErrorMessage(err, 'That code does not match'))
            }
          },
          'turn-off',
        )}
        {backBtn}
      </div>
    )
  }

  const row = (
    testId: string,
    pic: PicId,
    phrase: PhraseKey,
    value: string,
    onClick: () => void,
  ) => (
    <button
      type="button"
      data-testid={testId}
      disabled={busy}
      onClick={() => {
        setError(null)
        onClick()
      }}
      className="sm-press flex min-h-16 shrink-0 items-center gap-3 rounded-card bg-surface px-4 py-2 text-left"
    >
      <Pic id={pic} size="sm" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-semibold text-muted">
          {getPhraseText(phrase, lang)}
        </span>
        <span className="line-clamp-2 text-lg font-bold leading-snug text-ink [overflow-wrap:anywhere]">
          {value}
        </span>
      </span>
    </button>
  )
  const notSet = getPhraseText('not-set', lang)
  const textRow = (field: TextField) =>
    row(
      `account-${field}`,
      TEXT[field].pic,
      field,
      values[field] || notSet,
      () => {
        setDraft(values[field])
        setView({ kind: 'text', field })
      },
    )
  const lockOnNow = totpQuery.data?.enabled ?? false
  const pushText =
    push === 'on'
      ? getPhraseText('turn-on', lang)
      : push === 'blocked'
        ? getPhraseText('blocked', lang)
        : getPhraseText('turn-off', lang)

  return (
    <div
      data-testid="account"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
    >
      {textRow('my-name')}
      {isOwner && (
        <>
          {textRow('business-name')}
          {row(
            'account-message-language',
            'whatsapp',
            'message-language',
            LANG_OPTIONS.find((o) => o.lang === messageLang)?.native ?? '',
            () => setView({ kind: 'message-language' }),
          )}
          {textRow('gstin')}
          {textRow('receipt-footer')}
        </>
      )}

      {live && (
        <>
          {row(
            'account-change-password',
            'change-password',
            'change-password',
            '••••••••',
            () => {
              setDraft('')
              setNewPassword('')
              setView({ kind: 'password' })
            },
          )}
          {totpQuery.data &&
            row(
              'account-lock',
              'app-lock',
              'app-lock',
              getPhraseText(lockOnNow ? 'turn-on' : 'turn-off', lang),
              () => {
                if (lockOnNow) return go({ kind: 'lock-off' })
                void attempt(async () => {
                  setQr(null)
                  const setup = await lockBegin.mutateAsync()
                  go({ kind: 'lock-setup', setup })
                }, 'Could not start')
              },
            )}
          {(push === 'on' || push === 'off' || push === 'blocked') &&
            row('account-alerts', 'alerts', 'alerts', pushText, () => {
              if (push === 'blocked') return
              void attempt(async () => {
                if (push === 'on') {
                  await disablePush(orgId)
                  setPush('off')
                } else {
                  const res = await enablePush(orgId)
                  setPush(
                    res === 'on' ? 'on' : res === 'blocked' ? 'blocked' : 'off',
                  )
                  if (res !== 'on' && res !== 'blocked')
                    throw new Error('Could not turn on alerts')
                }
              }, 'Could not change alerts')
            })}
          {errorLine}
          <HoldToConfirm
            testId="account-sign-out-all"
            pic="sign-out-all"
            tone="reject"
            label="sign-out-all"
            ariaLabel="Press and hold to sign out on every phone"
            disabled={busy}
            className="shrink-0"
            onConfirm={() =>
              void attempt(() => signOutAll.mutateAsync(), 'Could not sign out')
            }
          />
        </>
      )}
      {!live && errorLine}
    </div>
  )
}
