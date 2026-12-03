import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ToastProvider } from '@/components/Toast'
import { AuthProvider } from '@/features/auth/AuthContext'
import { ME_STORAGE_KEY, ORG_STORAGE_KEY, TOKEN_STORAGE_KEY, type Me } from '@/features/auth/session'
import { AppRouter } from '@/routes/AppRouter'
import { getSimpleModeSnapshot, resetSimpleModeForTest, setSimpleModePref } from './simpleMode'

const OWNER: Me = {
  id: 'user-owner',
  phone: '9000000001',
  full_name: 'Meera Nair',
  memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role: 'owner', assigned_property_ids: [] }],
}

const HOME = {
  beds: { total: 4, occupied: 2, vacant: 2, on_notice: 0, reserved: 0 },
  dues_count: 0,
  dues_paise: 0,
  pending_checkins: 0,
  open_complaints: 0,
}

function renderAt(path: string) {
  localStorage.setItem(TOKEN_STORAGE_KEY, 'tok')
  localStorage.setItem(ORG_STORAGE_KEY, 'org-1')
  localStorage.setItem(ME_STORAGE_KEY, JSON.stringify(OWNER))
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = (input as Request).url
    const body = url.includes('/api/v1/home') ? HOME : url.includes('/auth/totp') ? { enabled: false } : []
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  resetSimpleModeForTest()
  setSimpleModePref('mode', 'on')
  setSimpleModePref('lang', 'kn')
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Simple Mode frame: language, exit, normal pages', () => {
  test('the language button shows the chosen letter and changes the language in place', async () => {
    renderAt('/owner')
    expect(await screen.findByTestId('simple-home')).toBeInTheDocument()
    const btn = screen.getByTestId('simple-language-btn')
    expect(btn.textContent).toBe('ಅ')

    fireEvent.click(btn)
    expect(screen.getByTestId('simple-language-picker')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Kannada' })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'Hindi' }))
    expect(getSimpleModeSnapshot().lang).toBe('hi')
    expect(screen.queryByTestId('simple-language-picker')).not.toBeInTheDocument()
    expect(screen.getByTestId('simple-language-btn').textContent).toBe('अ')
    expect(screen.getByTestId('simple-home')).toBeVisible()
  })

  test('back closes the language panel without changing anything', async () => {
    renderAt('/owner')
    await screen.findByTestId('simple-home')
    fireEvent.click(screen.getByTestId('simple-language-btn'))
    fireEvent.click(screen.getByTestId('simple-back-btn'))
    expect(screen.queryByTestId('simple-language-picker')).not.toBeInTheDocument()
    expect(getSimpleModeSnapshot().lang).toBe('kn')
  })

  test('exit is one tap then the green tick, from any Simple screen; the red cross stays', async () => {
    renderAt('/owner/s/complaint')
    fireEvent.click(await screen.findByTestId('simple-mode-exit'))
    expect(screen.getByTestId('simple-exit-confirm')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('simple-exit-no'))
    expect(screen.queryByTestId('simple-exit-confirm')).not.toBeInTheDocument()
    expect(getSimpleModeSnapshot().mode).toBe('on')

    fireEvent.click(screen.getByTestId('simple-mode-exit'))
    fireEvent.click(screen.getByTestId('simple-exit-yes'))
    expect(getSimpleModeSnapshot().mode).toBe('off')
    expect(await screen.findByRole('navigation', { name: 'Owner bottom navigation' })).toBeInTheDocument()
  })

  test('normal pages (Settings) keep the normal layout, so they still scroll and can turn the mode off', async () => {
    renderAt('/owner/settings')
    expect(await screen.findByRole('switch', { name: 'Simple Mode' })).toBeInTheDocument()
    expect(screen.queryByTestId('simple-shell')).not.toBeInTheDocument()
  })

  test('the normal home screen has the Simple Mode button again', async () => {
    setSimpleModePref('mode', 'off')
    renderAt('/owner')
    fireEvent.click(await screen.findByTestId('simple-mode-enter'))
    expect(await screen.findByTestId('simple-home')).toBeInTheDocument()
  })
})
