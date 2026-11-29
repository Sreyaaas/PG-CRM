import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ToastProvider } from '@/components/Toast'
import { AuthProvider } from '@/features/auth/AuthContext'
import { ORG_STORAGE_KEY, TOKEN_STORAGE_KEY } from '@/features/auth/session'
import { AppRouter } from '@/routes/AppRouter'

const ME = {
  id: 'user-ravi',
  phone: '9000000002',
  full_name: 'Ravi',
  memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role: 'caretaker', assigned_property_ids: ['prop-1'] }],
}
const PROPERTY = { id: 'prop-1', name: 'Sunrise HSR', is_active: true }
const stay = (id: string, name: string) => ({
  id: `s-${id}`, stay_type: 'monthly', status: 'active', rent_paise: 600000, check_in_date: '2026-10-01',
  expected_vacate_date: null, resident: { id, full_name: name },
})
const BOARD = {
  rooms: [
    {
      id: 'room-102', label: '102', floor: 1, sharing: 2, is_ac: false,
      beds: [
        { id: 'b1', label: '102-A', status: 'occupied', base_rent_paise: 600000, is_active: true, stay: stay('res-1', 'Siddharth Jain') },
        { id: 'b2', label: '102-B', status: 'vacant', base_rent_paise: 600000, is_active: true, stay: null },
      ],
    },
    {
      id: 'room-201', label: '201', floor: 2, sharing: 1, is_ac: true,
      beds: [{ id: 'b3', label: '201-A', status: 'on_notice', base_rent_paise: 900000, is_active: true, stay: stay('res-2', 'Pooja Gowda') }],
    },
  ],
}
const COMPLAINTS = [
  { id: 'c1', title: 'Wi-Fi down on 2nd floor', status: 'open', priority: 'urgent', property_name: 'Sunrise HSR', bed_label: null, room_label: null, resident_name: 'Pooja Gowda' },
  { id: 'c2', title: 'Old leak', status: 'resolved', priority: 'low', property_name: 'Sunrise HSR', bed_label: null, room_label: null, resident_name: null },
]

// GET /residents?status=all&q=… : what the bed board cannot show (phones, people who moved out).
const SERVER_RESIDENTS = [
  {
    id: 'res-1', full_name: 'Siddharth Jain', phone: '9845012345', property_id: 'prop-1', property_name: 'Sunrise HSR',
    stay_id: 's-res-1', stay_status: 'active', stay_type: 'monthly', room_label: '102', bed_label: '102-A',
    rent_paise: 600000, check_in_date: '2026-10-01', expected_vacate_date: null, outstanding_paise: 0,
  },
  {
    id: 'res-9', full_name: 'Meera Old', phone: '9000099999', property_id: 'prop-1', property_name: 'Sunrise HSR',
    stay_id: null, stay_status: null, stay_type: null, room_label: null, bed_label: null,
    rent_paise: null, check_in_date: null, expected_vacate_date: null, outstanding_paise: 0,
  },
]

function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

function renderApp() {
  window.localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt')
  window.localStorage.setItem('pgcrm_me', JSON.stringify(ME))
  window.localStorage.setItem(ORG_STORAGE_KEY, 'org-1')
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const path = new URL((input as Request).url).pathname
    if (path.endsWith('/properties')) return json([PROPERTY])
    if (path === '/api/v1/bed-board') return json({ properties: [{ id: PROPERTY.id, name: PROPERTY.name, rooms: BOARD.rooms }] })
    if (path.endsWith('/bed-board')) return json(BOARD)
    if (path.endsWith('/complaints')) return json(COMPLAINTS)
    if (path === '/api/v1/residents') {
      const q = new URL((input as Request).url).searchParams.get('q') ?? ''
      return json(SERVER_RESIDENTS.filter((r) => r.phone.includes(q) || r.full_name.toLowerCase().includes(q)))
    }
    return json([])
  })
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/caretaker']}>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('Global search', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  test('finds residents by name or bed, rooms by number, and open complaints only', async () => {
    renderApp()
    fireEvent.click(await screen.findByRole('button', { name: 'Search name, phone or room' }))
    const dialog = await screen.findByRole('dialog', { name: 'Search' })
    const input = within(dialog).getByRole('combobox', { name: 'Search residents, rooms and complaints' })

    fireEvent.change(input, { target: { value: '102' } })
    const residents = await within(dialog).findByRole('region', { name: 'Residents' })
    expect(within(residents).getByRole('option', { name: /^Siddharth Jain, 102-A · Room 102/ })).toBeInTheDocument()
    const rooms = within(dialog).getByRole('region', { name: 'Rooms' })
    expect(within(rooms).getByRole('option', { name: /^Room 102, .*1 free$/ })).toBeInTheDocument()
    expect(within(rooms).getByRole('option', { name: /^Bed 102-B, .*Free$/ })).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'pooja' } })
    const hits = await within(dialog).findByRole('region', { name: 'Residents' })
    expect(within(hits).getByRole('option', { name: /^Pooja Gowda, .*On notice$/ })).toBeInTheDocument()
    // Her open complaint matches by resident name; a resolved complaint never shows.
    const complaints = within(dialog).getByRole('region', { name: 'Complaints' })
    expect(within(complaints).getByRole('option', { name: /^Wi-Fi down on 2nd floor/ })).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'leak' } })
    expect(await within(dialog).findByText('Nothing matches “leak”.')).toBeInTheDocument()
  })

  test('one search per screen: home and Residents use their own box, the top-bar icon shows everywhere else', async () => {
    renderApp()
    expect(await screen.findByRole('button', { name: 'Search name, phone or room' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Search residents, rooms and complaints' })).not.toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('link', { name: /^More$/ })[0])
    expect(await screen.findByRole('button', { name: 'Search residents, rooms and complaints' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Search name, phone or room' })).not.toBeInTheDocument()

    // Residents has its own filter box, so no icon there either.
    fireEvent.click(screen.getAllByRole('link', { name: /^People$/ })[0])
    expect(await screen.findByRole('searchbox', { name: 'Filter residents by name or bed' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Search residents, rooms and complaints' })).not.toBeInTheDocument()
  })

  test('Ctrl+K opens search from anywhere', async () => {
    renderApp()
    await screen.findByRole('button', { name: 'Search name, phone or room' })
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(await screen.findByRole('dialog', { name: 'Search' })).toBeInTheDocument()
  })

  async function openSearch() {
    renderApp()
    fireEvent.click(await screen.findByRole('button', { name: 'Search name, phone or room' }))
    const dialog = await screen.findByRole('dialog', { name: 'Search' })
    const input = within(dialog).getByRole('combobox', { name: 'Search residents, rooms and complaints' })
    return { dialog, input }
  }

  test('forgives partial words and a typo, and finds a free bed by its label', async () => {
    const { dialog, input } = await openSearch()
    fireEvent.change(input, { target: { value: 'jain sid' } })
    expect(await within(dialog).findByRole('option', { name: /Siddharth Jain/ })).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'siddarth' } })
    expect(await within(dialog).findByRole('option', { name: /Siddharth Jain/ })).toBeInTheDocument()

    fireEvent.change(input, { target: { value: '102-b' } })
    const rooms = await within(dialog).findByRole('region', { name: 'Rooms' })
    expect(within(rooms).getByRole('option', { name: /^Bed 102-B/ })).toBeInTheDocument()
  })

  test('finds a resident by the last digits of the phone, and residents who moved out', async () => {
    const { dialog, input } = await openSearch()
    fireEvent.change(input, { target: { value: '12345' } })
    expect(await within(dialog).findByRole('option', { name: /^Siddharth Jain, .*9845012345/ })).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'meera' } })
    expect(await within(dialog).findByRole('option', { name: /^Meera Old, Moved out.*Moved out$/ })).toBeInTheDocument()
  })

  test('everyday words find screens and actions', async () => {
    const { dialog, input } = await openSearch()
    fireEvent.change(input, { target: { value: 'rent' } })
    const goTo = await within(dialog).findByRole('region', { name: 'Go to' })
    expect(within(goTo).getByRole('option', { name: /Log a payment/ })).toBeInTheDocument()
    expect(within(goTo).getByRole('option', { name: /^Dues,/ })).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'leaving' } })
    expect(await within(dialog).findByRole('option', { name: /On notice/ })).toBeInTheDocument()
  })

  test('before typing: shortcuts and examples; a picked result shows under Recent next time', async () => {
    const { dialog, input } = await openSearch()
    expect(within(dialog).getByRole('region', { name: 'Shortcuts' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /Vacant beds/ })).toBeInTheDocument()

    fireEvent.change(input, { target: { value: '201' } })
    fireEvent.click(await within(dialog).findByRole('option', { name: /^Room 201/ }))
    // Opens the bed board on that room.
    expect(await screen.findByRole('region', { name: 'Room 201' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Search' })).not.toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: 'Search residents, rooms and complaints' }))
    const again = await screen.findByRole('dialog', { name: 'Search' })
    const recent = within(again).getByRole('region', { name: 'Recent' })
    expect(within(recent).getByRole('option', { name: /^Room 201/ })).toBeInTheDocument()
    fireEvent.click(within(recent).getByRole('button', { name: 'Clear' }))
    expect(within(again).queryByRole('region', { name: 'Recent' })).not.toBeInTheDocument()
  })
})
