import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'vitest'
import { Pic } from './Pic'
import { ALL_PIC_IDS, PICTURES, type PicId } from './pictures'

const SECTION_4_IDS: PicId[] = [
  // Added with the owner/caretaker split: My cash, complaint Fixed, New complaint, late fee
  'my-cash',
  'fixed',
  'new-complaint',
  'late-fee',
  'this-month',
  'setup',
  'add',
  'staff',
  'scan',
  'upi-check',
  'history',
  'tenant',
  // Added with the in-mode language button and exit confirm
  'exit',
  'language',
  'bed-empty',
  'bed-occupied',
  'bed-leaving',
  'bed-booked',
  'money-due',
  'collect-rent',
  'cash',
  'upi-qr',
  'person-arriving',
  'complaint',
  'c-wifi',
  'c-water',
  'c-electricity',
  'c-plumbing',
  'c-ac',
  'c-cleaning',
  'c-food',
  'c-security',
  'c-other',
  'expense',
  'e-water_tanker',
  'e-electricity_bescom',
  'e-groceries',
  'e-gas_lpg',
  'e-maintenance_repairs',
  'e-cleaning',
  'e-internet',
  'e-staff_salary',
  'e-security',
  'e-other',
  'bill-photo',
  'approve',
  'reject',
  'discount',
  'approvals',
  'tenants',
  'short-stay',
  'add-bed',
  'poster',
  'account',
  'app-lock',
  'alerts',
  'change-password',
  'sign-out-all',
  'address',
  'bank-details',
  'house-rules',
  'close-building',
  'daily-rate',
  'rules',
  'details',
  'police-check',
  'food',
  'vehicle',
  'activity',
  'close-day',
  'spends',
  'caretaker',
  'owner',
  'cash-handover',
  'building',
  'room',
  'calendar',
  'whatsapp',
  'call',
  'help',
  'helper-call',
  'ok',
  'cancel',
  'home',
  'back',
  'more',
  'speak',
]

describe('SM-02 Picture component and dictionary', () => {
  afterEach(() => {
    cleanup()
  })

  test('[SM-02/AC1,AC3] <Pic> renders SVG first with accessible name, and falls back to lucide placeholder on error', () => {
    render(<Pic id="bed-empty" />)
    const img = screen.getByRole('img', { name: 'Empty bed' })
    expect(img.tagName).toBe('IMG')
    expect(img).toHaveAttribute('src', '/simple/pics/bed-empty.svg')

    fireEvent.error(img)

    const fallback = screen.getByRole('img', { name: 'Empty bed' })
    expect(fallback.tagName).toBe('SPAN')
    expect(fallback.querySelector('svg')).not.toBeNull()
  })

  test('[SM-02/AC2] every id in section 4 exists in pictures.ts with a non-empty label', () => {
    for (const id of SECTION_4_IDS) {
      expect(PICTURES[id]).toBeDefined()
      expect(PICTURES[id].label.trim().length).toBeGreaterThan(0)
    }
    expect(ALL_PIC_IDS.length).toBe(SECTION_4_IDS.length)
  })
})
