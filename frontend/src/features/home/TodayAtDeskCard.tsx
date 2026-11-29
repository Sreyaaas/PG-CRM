import { useState } from 'react'
import { DoorOpen, LogIn } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useToast } from '@/components/Toast'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardList } from '@/components/ui/card'
import { Avatar, ListRow, ROW_LINK } from '@/components/ui/misc'
import { getErrorMessage, useCheckInMutation } from '@/features/residents/api'
import { deskItems, type DeskItem } from './deskItems'
import type { BoardBedWithRoom } from './useBoards'

function lateLabel(item: DeskItem): string {
  if (item.late === 0) return item.kind === 'arrival' ? 'Arriving today' : 'Leaving today'
  const days = `${item.late} ${item.late === 1 ? 'day' : 'days'}`
  return item.kind === 'arrival' ? `Due ${days} ago` : `Should have left ${days} ago`
}

function ArriveButton({ residentId, stayId, name }: { residentId: string; stayId: string; name: string }) {
  const { showToast } = useToast()
  const checkIn = useCheckInMutation(residentId)
  const [done, setDone] = useState(false)
  if (done) return <Badge tone="success">Arrived</Badge>
  return (
    <Button
      type="button"
      size="sm"
      variant="brand"
      disabled={checkIn.isPending}
      aria-label={`Mark ${name} arrived`}
      onClick={() =>
        checkIn.mutate(stayId, {
          onSuccess: () => {
            setDone(true)
            showToast(`${name} checked in`, 'success')
          },
          onError: (err) => showToast(getErrorMessage(err, 'Unable to mark arrived.'), 'error'),
        })
      }
    >
      {checkIn.isPending ? 'Saving…' : 'Arrived'}
    </Button>
  )
}

export function TodayAtDeskCard({
  beds,
  base,
  showProperty,
}: {
  beds: BoardBedWithRoom[]
  base: '/owner' | '/caretaker'
  showProperty: boolean
}) {
  const items = deskItems(beds)
  if (items.length === 0) return null
  const arrivals = items.filter((i) => i.kind === 'arrival').length
  const departures = items.length - arrivals

  return (
    <Card className="overflow-hidden" aria-label="Today at the desk">
      <CardHeader
        title="Today at the desk"
        description={[
          arrivals > 0 ? `${arrivals} to check in` : null,
          departures > 0 ? `${departures} to move out` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      />
      <CardList>
        {items.map((item) => {
          const s = item.bed.stay!
          const where = showProperty ? `${item.bed.propertyName} · ${item.bed.label}` : `Bed ${item.bed.label}`
          return (
            <li key={`${item.kind}-${s.id}`} className="flex items-center gap-2 pr-3 sm:pr-4">
              <Link to={`${base}/residents/${s.resident.id}`} className={`${ROW_LINK} min-w-0 flex-1`}>
                <ListRow
                  leading={
                    <span className="relative">
                      <Avatar name={s.resident.full_name} />
                      <span
                        aria-hidden="true"
                        className={
                          'absolute -bottom-1 -right-1 inline-flex size-5 items-center justify-center rounded-full ring-2 ring-surface [&_svg]:size-3 ' +
                          (item.kind === 'arrival' ? 'bg-success-soft text-success-ink' : 'bg-warning-soft text-warning-ink')
                        }
                      >
                        {item.kind === 'arrival' ? <LogIn /> : <DoorOpen />}
                      </span>
                    </span>
                  }
                  title={s.resident.full_name}
                  meta={
                    <>
                      {where} ·{' '}
                      <span className={item.late > 0 ? 'font-semibold text-danger-ink' : undefined}>{lateLabel(item)}</span>
                    </>
                  }
                />
              </Link>
              {item.kind === 'arrival' ? (
                <ArriveButton residentId={s.resident.id} stayId={s.id} name={s.resident.full_name} />
              ) : (
                <Button asChild size="sm" variant="secondary">
                  <Link to={`${base}/residents/${s.resident.id}`} aria-label={`Move ${s.resident.full_name} out`}>
                    Move out
                  </Link>
                </Button>
              )}
            </li>
          )
        })}
      </CardList>
    </Card>
  )
}
