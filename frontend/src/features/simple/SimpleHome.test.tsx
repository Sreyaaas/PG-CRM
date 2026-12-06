import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest'
import { ToastProvider } from '@/components/Toast'
import { AuthProvider } from '@/features/auth/AuthContext'
import { ME_STORAGE_KEY, ORG_STORAGE_KEY, TOKEN_STORAGE_KEY, type Me } from '@/features/auth/session'
import { AppRouter } from '@/routes/AppRouter'
import { resetSimpleModeForTest, setSimpleModePref } from './simpleMode'
import { VOICE_PACKS } from './voice/packs.generated'
import { resetVoiceForTest } from './voice/speak'

const OWNER_ME: Me = {
  id: 'user-owner',
  phone: '9000000001',
  full_name: 'Meera Nair',
  memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role: 'owner', assigned_property_ids: [] }],
}

const CARETAKER_ME: Me = {
  id: 'user-ct',
  phone: '9000000002',
  full_name: 'Ravi Kumar',
  memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role: 'caretaker', assigned_property_ids: ['prop-1'] }],
}

function reqInfo(input: RequestInfo | URL, init?: RequestInit) {
  if (input instanceof Request) {
    return { url: input.url, method: input.method.toUpperCase() }
  }
  return { url: String(input), method: (init?.method ?? 'GET').toUpperCase() }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderApp(me: Me, initialPath: string) {
  localStorage.setItem(TOKEN_STORAGE_KEY, 'tok')
  localStorage.setItem(ORG_STORAGE_KEY, 'org-1')
  localStorage.setItem(ME_STORAGE_KEY, JSON.stringify(me))
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialPath]}>
        <ToastProvider>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('SM-04 Simple shell & home + SM-11 Help, helper call & practice mode', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSimpleModeForTest()
    resetVoiceForTest()
    setSimpleModePref('mode', 'on')
    setSimpleModePref('lang', 'en')
    setSimpleModePref('tapMode', 'confident')
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  test('[SM-04/AC1,AC2,AC3,AC4] SimpleShell hides sidebar, WaitingStrip shows non-zero counts, caretakers never see owner tiles', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        const { url } = reqInfo(input, init)
        if (url.includes('/api/v1/home')) {
          return Promise.resolve(
            jsonResponse({
              role: 'caretaker',
              beds: { total: 10, occupied: 7, vacant: 2, on_notice: 1, reserved: 0 },
              pending_checkins: 0,
              dues_count: 3,
              dues_paise: 2550000,
              overdue_count: 1,
              overdue_paise: 850000,
              open_complaints: 0,
              cash_in_hand_paise: 1250000,
              moving_out_soon: [],
              setup: [],
              owner: null,
              caretaker: null,
            }),
          )
        }
        return Promise.resolve(jsonResponse([]))
      }),
    )

    renderApp(CARETAKER_ME, '/caretaker')

    await waitFor(() => expect(screen.getByTestId('simple-shell')).toBeInTheDocument())
    expect(screen.getByTestId('simple-back-btn')).toBeInTheDocument()
    expect(screen.getByTestId('simple-speak-btn')).toBeInTheDocument()
    expect(screen.getByTestId('simple-home-btn')).toBeInTheDocument()
    expect(screen.queryByTestId('simple-help-button')).not.toBeInTheDocument()

    // Waiting strip shows only non-zero counts (due=3, leaving=1; not waiting=0 or complaint=0)
    await waitFor(() => expect(screen.getByTestId('waiting-strip')).toBeInTheDocument())
    expect(screen.getByTestId('waiting-due')).toHaveTextContent('3')
    expect(screen.getByTestId('waiting-leaving')).toHaveTextContent('1')
    expect(screen.queryByTestId('waiting-waiting')).not.toBeInTheDocument()
    expect(screen.queryByTestId('waiting-complaint')).not.toBeInTheDocument()

    // Caretaker never sees owner-only tiles
    expect(screen.queryByTestId('simple-tile-approvals')).not.toBeInTheDocument()
    expect(screen.queryByTestId('simple-tile-cash')).not.toBeInTheDocument()
    expect(screen.getByTestId('simple-tile-collect')).toBeInTheDocument()
    expect(screen.getByTestId('simple-tile-expense')).toBeInTheDocument()
    expect(screen.getByTestId('simple-tile-mycash')).toBeInTheDocument()
    // The caretaker's top card is the cash in their hand, not the rent still owed
    expect(screen.getByTestId('simple-money-card')).toHaveTextContent('My cash')
    expect(screen.getByTestId('simple-money-card')).toHaveTextContent('12,500')
    expect(screen.getByTestId('simple-role-badge')).toHaveTextContent('Caretaker')
  })

  test('the owner watches and decides: no Collect, Expense or My cash tiles', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        const { url } = reqInfo(input, init)
        if (url.includes('/api/v1/home')) {
          return Promise.resolve(
            jsonResponse({
              role: 'owner',
              beds: { total: 10, occupied: 7, vacant: 2, on_notice: 1, reserved: 0 },
              pending_checkins: 1,
              dues_count: 3,
              dues_paise: 2550000,
              overdue_count: 1,
              overdue_paise: 850000,
              open_complaints: 0,
              cash_in_hand_paise: 410000,
              moving_out_soon: [],
              setup: [],
            }),
          )
        }
        return Promise.resolve(jsonResponse([]))
      }),
    )

    renderApp(OWNER_ME, '/owner')

    await waitFor(() => expect(screen.getByTestId('simple-money-card')).toBeInTheDocument())
    for (const id of ['approvals', 'cash', 'waiting', 'beds', 'leaving', 'complaint']) {
      expect(screen.getByTestId(`simple-tile-${id}`)).toBeInTheDocument()
    }
    for (const id of ['collect', 'expense', 'mycash']) {
      expect(screen.queryByTestId(`simple-tile-${id}`)).not.toBeInTheDocument()
    }
    expect(screen.getByTestId('simple-money-card')).toHaveTextContent('25,500')
    expect(screen.getByTestId('simple-role-badge')).toHaveTextContent('Owner')
    // The cash caretakers are holding for the owner, under the rent still due
    expect(screen.getByTestId('simple-owner-cash')).toHaveTextContent('4,100')
  })

  test('[SM-11/AC2] Helper phone can be set and Home call button uses it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ role: 'owner', beds: { total: 1, occupied: 1, vacant: 0, on_notice: 0, reserved: 0 }, pending_checkins: 0, dues_count: 0, dues_paise: 0, overdue_count: 0, overdue_paise: 0, open_complaints: 0, moving_out_soon: [], setup: [], owner: null, caretaker: null })))

    setSimpleModePref('helperPhone', '9876543210')
    renderApp(OWNER_ME, '/owner')

    await waitFor(() => expect(screen.getByTestId('simple-helper-call')).toBeInTheDocument())
    expect(screen.getByTestId('simple-helper-call')).toHaveAttribute('href', 'tel:9876543210')
  })

  test('[SM-11/AC3] Practice mode shows fake data and never sends a write request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]))
    vi.stubGlobal('fetch', fetchMock)

    setSimpleModePref('practice', 'on')
    renderApp(OWNER_ME, '/owner/s/approvals')

    await waitFor(() => expect(screen.getByTestId('simple-approvals')).toBeInTheDocument())
    expect(screen.getByTestId('simple-practice-badge')).toBeInTheDocument()

    // Check no POST/PATCH fetch was called
    const writeCalls = fetchMock.mock.calls.filter(([, init]) => {
      const m = (init as RequestInit | undefined)?.method?.toUpperCase()
      return m === 'POST' || m === 'PATCH' || m === 'PUT' || m === 'DELETE'
    })
    expect(writeCalls).toHaveLength(0)
  })
  test('the chosen language voice pack downloads even when the phone lists a voice, and the speaker plays it', async () => {
    // A phone that lists a Kannada voice (often one whose sound was never installed).
    const phoneSpeak = vi.fn()
    vi.stubGlobal('speechSynthesis', { getVoices: () => [{ lang: 'kn-IN', name: 'Kannada' }], speak: phoneSpeak, cancel: vi.fn() })
    vi.stubGlobal('SpeechSynthesisUtterance', class {})
    const started: unknown[] = []
    class FakeBuffer {
      duration = 0.3
      sampleRate = 24000
      getChannelData() {
        return new Float32Array([0.5])
      }
    }
    vi.stubGlobal(
      'AudioContext',
      class {
        state = 'running'
        currentTime = 0
        destination = {}
        resume = async () => undefined
        decodeAudioData = async () => new FakeBuffer()
        createBuffer = () => new FakeBuffer()
        createBufferSource = () => ({ connect: () => undefined, start: (t: number) => started.push(t), stop: () => undefined, onended: null })
      },
    )
    // A one-clip pack saying 'home'.
    const header = new TextEncoder().encode(JSON.stringify({ v: 1, lang: 'kn', clips: { home: [0, 3] } }))
    const file = new Uint8Array(4 + header.length + 3)
    new DataView(file.buffer).setUint32(0, header.length, true)
    file.set(header, 4)
    const real = VOICE_PACKS.kn
    VOICE_PACKS.kn = { url: '/voice/kn-test.pack', bytes: file.byteLength }
    onTestFinished(() => {
      VOICE_PACKS.kn = real
    })
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const { url } = reqInfo(input, init)
      if (url.endsWith('/voice/kn-test.pack')) return Promise.resolve(new Response(file.slice().buffer))
      return Promise.resolve(jsonResponse([]))
    })
    vi.stubGlobal('fetch', fetchMock)
    setSimpleModePref('lang', 'kn')

    renderApp(CARETAKER_ME, '/caretaker')
    await waitFor(() => expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/voice/kn-test.pack'))).toBe(true))
    await waitFor(() => expect(screen.queryByTestId('voice-pack-progress')).not.toBeInTheDocument())

    fireEvent.click(screen.getByTestId('simple-speak-btn'))
    await waitFor(() => expect(started).toHaveLength(1))
    expect(phoneSpeak).not.toHaveBeenCalled()
  })
})
