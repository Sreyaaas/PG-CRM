import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { NotificationsCard } from './NotificationsCard'

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({ membership: { org_id: 'org-1', role: 'owner' } }),
}))

const sendTestPush = vi.fn()
vi.mock('./push', () => ({
  getPushState: () => Promise.resolve('on'),
  enablePush: vi.fn(),
  disablePush: vi.fn(),
  sendTestPush: (orgId: string) => sendTestPush(orgId),
}))

describe('Notifications card', () => {
  afterEach(() => {
    cleanup()
    sendTestPush.mockReset()
  })

  test('when on, a test notification can be sent to this phone (demo without a second account)', async () => {
    sendTestPush.mockResolvedValue({ ok: true, message: 'Sent. It arrives in a few seconds.' })
    render(<NotificationsCard />)
    fireEvent.click(await screen.findByRole('button', { name: 'Send a test notification' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Sent. It arrives in a few seconds.')
    expect(sendTestPush).toHaveBeenCalledWith('org-1')
  })

  test('a failed test says what to do', async () => {
    sendTestPush.mockResolvedValue({ ok: false, message: "Couldn't reach this device." })
    render(<NotificationsCard />)
    fireEvent.click(await screen.findByRole('button', { name: 'Send a test notification' }))
    expect(await screen.findByRole('status')).toHaveTextContent("Couldn't reach this device.")
  })
})
