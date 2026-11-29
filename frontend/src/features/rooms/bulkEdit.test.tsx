import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ToastProvider } from '@/components/Toast'
import { AuthProvider } from '@/features/auth/AuthContext'
import { ORG_STORAGE_KEY, TOKEN_STORAGE_KEY } from '@/features/auth/session'
import { RoomsPage } from './RoomsPage'

const OWNER = {
  id: 'u', phone: '9000000001', full_name: 'Owner',
  memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role: 'owner', assigned_property_ids: [] }],
}
const bed = (id: string) => ({ id, label: id, status: 'vacant', base_rent_paise: 600000, is_active: true, stay: null })
const BOARD = {
  rooms: [
    { id: 'r1', label: '101', floor: 1, sharing: 1, is_ac: false, beds: [bed('101-A')] },
    { id: 'r2', label: '102', floor: 1, sharing: 1, is_ac: false, beds: [bed('102-A')] },
    { id: 'r3', label: '201', floor: 2, sharing: 1, is_ac: false, beds: [bed('201-A')] },
  ],
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('Bulk edit rooms', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt')
    localStorage.setItem('pgcrm_me', JSON.stringify(OWNER))
    localStorage.setItem(ORG_STORAGE_KEY, 'org-1')
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  test('select a floor, set rent and AC once, one all-or-nothing request', async () => {
    const posts: unknown[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const req = input as Request
      const path = new URL(req.url).pathname
      if (path.endsWith('/rooms/bulk-update')) {
        posts.push(await req.clone().json())
        return json([])
      }
      if (path.endsWith('/bed-board')) return json(BOARD)
      if (path.endsWith('/properties/p1')) return json({ id: 'p1', name: 'Sunrise HSR' })
      return json([])
    })
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/owner/properties/p1/rooms']}>
            <AuthProvider>
              <Routes>
                <Route path="/owner/properties/:propertyId/rooms" element={<RoomsPage />} />
              </Routes>
            </AuthProvider>
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Select rooms' }))
    const bar = screen.getByLabelText('Bulk edit rooms')
    fireEvent.click(within(bar).getByRole('button', { name: 'Floor 1' }))
    expect(within(bar).getByText('2 rooms selected')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Select room 201' })).not.toBeChecked()

    fireEvent.click(within(bar).getByRole('button', { name: 'Edit together' }))
    const sheet = await screen.findByRole('dialog', { name: 'Edit 2 rooms' })
    const apply = within(sheet).getByRole('button', { name: 'Apply to 2 rooms' })
    expect(apply).toBeDisabled() // nothing to change yet
    fireEvent.change(within(sheet).getByLabelText('Rent per bed'), { target: { value: '9,500' } })
    fireEvent.click(within(within(sheet).getByRole('group', { name: 'AC' })).getByRole('button', { name: 'AC' }))
    fireEvent.click(apply)

    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]).toEqual({ room_ids: ['r1', 'r2'], is_ac: true, bed_rent_paise: 950000 })
  })
})
