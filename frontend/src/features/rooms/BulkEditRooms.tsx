import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiClient } from '@/api/client'
import { useToast } from '@/components/Toast'
import { Chip } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, MoneyInput } from '@/components/ui/input'
import { Notice } from '@/components/ui/misc'
import { Sheet } from '@/components/ui/sheet'
import { parseRupeesToPaise } from '@/lib/money'
import { useOrgId } from '@/features/properties/api'
import type { BoardRoom } from './api'

type Ac = 'keep' | 'ac' | 'non_ac'

/** Bar shown while rooms are being picked: count, select-all, and the button that opens the edit sheet. */
export function BulkSelectBar({
  rooms,
  selected,
  onChange,
  onEdit,
  onCancel,
}: {
  rooms: BoardRoom[]
  selected: Set<string>
  onChange: (next: Set<string>) => void
  onEdit: () => void
  onCancel: () => void
}) {
  const floors = Array.from(new Set(rooms.map((r) => r.floor).filter((f): f is number => f != null))).sort(
    (a, b) => a - b,
  )
  const pick = (ids: string[]) => onChange(new Set(ids))
  return (
    <div
      aria-label="Bulk edit rooms"
      className="sticky top-[calc(var(--topbar-h)+env(safe-area-inset-top)+8px)] z-20 flex flex-col gap-2.5 rounded-card border border-[color-mix(in_oklab,var(--brand)_40%,var(--line))] bg-surface p-3 shadow-lg"
    >
      <div className="flex items-center gap-2">
        <span className="flex-1 text-[14px] font-semibold text-ink tabular-nums">
          {selected.size === 0 ? 'Tap rooms to select them' : `${selected.size} ${selected.size === 1 ? 'room' : 'rooms'} selected`}
        </span>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" variant="brand" size="sm" disabled={selected.size === 0} onClick={onEdit}>
          Edit together
        </Button>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Quick select">
        <Chip pressed={selected.size === rooms.length && rooms.length > 0} onClick={() => pick(rooms.map((r) => r.id))}>
          All {rooms.length}
        </Chip>
        {floors.map((f) => (
          <Chip key={f} onClick={() => pick(rooms.filter((r) => r.floor === f).map((r) => r.id))}>
            Floor {f}
          </Chip>
        ))}
        <Chip onClick={() => pick(rooms.filter((r) => r.is_ac).map((r) => r.id))}>AC</Chip>
        <Chip onClick={() => pick(rooms.filter((r) => !r.is_ac).map((r) => r.id))}>Non-AC</Chip>
        {selected.size > 0 && <Chip onClick={() => pick([])}>Clear</Chip>}
      </div>
    </div>
  )
}

/** The same change for every selected room, in one all-or-nothing request. Blank fields stay as they are. */
export function BulkEditSheet({
  open,
  onClose,
  propertyId,
  rooms,
  onDone,
}: {
  open: boolean
  onClose: () => void
  propertyId: string
  rooms: BoardRoom[]
  onDone: () => void
}) {
  const orgId = useOrgId()
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const [floor, setFloor] = useState('')
  const [ac, setAc] = useState<Ac>('keep')
  const [area, setArea] = useState('')
  const [rent, setRent] = useState('')
  const [error, setError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: async () => {
      const body: { room_ids: string[]; floor?: number; is_ac?: boolean; area_sqft?: number; bed_rent_paise?: number } =
        { room_ids: rooms.map((r) => r.id) }
      if (floor.trim()) body.floor = Number(floor.trim())
      if (ac !== 'keep') body.is_ac = ac === 'ac'
      if (area.trim()) body.area_sqft = Number(area.trim())
      if (rent.trim()) body.bed_rent_paise = parseRupeesToPaise(rent)
      const { data } = await apiClient.POST('/api/v1/properties/{property_id}/rooms/bulk-update', {
        params: { path: { property_id: propertyId }, header: { 'x-org-id': orgId } },
        body,
      })
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ['bed-board', orgId] })
      showToast(`Updated ${saved.length} ${saved.length === 1 ? 'room' : 'rooms'}`, 'success')
      const crowded = saved.filter((r) => r.warning).map((r) => r.label)
      if (crowded.length) showToast(`Below 70 sq ft per resident: ${crowded.join(', ')}`, 'error')
      setFloor('')
      setAc('keep')
      setArea('')
      setRent('')
      onDone()
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Unable to update the rooms.'),
  })

  const nothing = !floor.trim() && ac === 'keep' && !area.trim() && !rent.trim()
  const badNumber =
    (floor.trim() && !/^-?\d+$/.test(floor.trim())) ||
    (area.trim() && !/^\d+$/.test(area.trim())) ||
    (rent.trim() && !/^[₹\d,\s]+(\.\d{1,2})?$/.test(rent.trim()))

  if (!open) return null
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Edit ${rooms.length} ${rooms.length === 1 ? 'room' : 'rooms'}`}
      description={rooms.map((r) => r.label).join(', ')}
      footer={
        <Button
          type="button"
          variant="brand"
          size="lg"
          disabled={nothing || Boolean(badNumber) || mutation.isPending}
          onClick={() => {
            setError(null)
            mutation.mutate()
          }}
        >
          {mutation.isPending ? 'Saving…' : `Apply to ${rooms.length} ${rooms.length === 1 ? 'room' : 'rooms'}`}
        </Button>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <p className="text-[13.5px] text-muted">Leave a field blank to keep it as it is in each room.</p>
        {error && <Notice role="alert">{error}</Notice>}
        <Field id="bulk-rent" label="Rent per bed" hint="For new check-ins. Residents already staying keep their rent.">
          <MoneyInput id="bulk-rent" placeholder="Keep as is" value={rent} onChange={(e) => setRent(e.target.value)} />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-[14px] font-medium text-ink">AC</span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="AC">
            <Chip pressed={ac === 'keep'} onClick={() => setAc('keep')}>
              Keep as is
            </Chip>
            <Chip pressed={ac === 'ac'} onClick={() => setAc('ac')}>
              AC
            </Chip>
            <Chip pressed={ac === 'non_ac'} onClick={() => setAc('non_ac')}>
              Non-AC
            </Chip>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field id="bulk-floor" label="Floor">
            <Input
              id="bulk-floor"
              inputMode="numeric"
              placeholder="Keep as is"
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
            />
          </Field>
          <Field id="bulk-area" label="Area (sq ft)">
            <Input
              id="bulk-area"
              inputMode="numeric"
              placeholder="Keep as is"
              value={area}
              onChange={(e) => setArea(e.target.value)}
            />
          </Field>
        </div>
        {badNumber && <p className="text-[13px] text-danger-ink">Use whole numbers (rent may have paise).</p>}
      </div>
    </Sheet>
  )
}
