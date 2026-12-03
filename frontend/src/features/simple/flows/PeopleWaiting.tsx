import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { usePendingCheckins } from '@/features/checkins/useCheckins'
import { AllClear } from '../parts/AllClear'
import { Pic } from '../pics/Pic'
import { PRACTICE_CHECKINS } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'

export function PeopleWaiting() {
  const navigate = useNavigate()
  const { membership } = useAuth()
  const { isPractice, turnOff } = useSimpleMode()
  const base = membership?.role === 'owner' ? '/owner' : '/caretaker'

  const checkinsQuery = usePendingCheckins()
  const list = isPractice
    ? PRACTICE_CHECKINS
    : Array.isArray(checkinsQuery.data)
      ? checkinsQuery.data
      : []

  if (!isPractice && checkinsQuery.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="person-arriving" size="xl" />
      </div>
    )
  }

  if (list.length === 0) {
    return (
      <AllClear topic="person-arriving" testId="simple-waiting-empty" />
    )
  }

  return (
    <div data-testid="simple-waiting" className="my-auto grid grid-cols-1 gap-3">
      {list.slice(0, 6).map((req) => {
        const id = (req as { id: string }).id
        const room = (req as { preferred_room?: string | null }).preferred_room
        return (
          <button
            key={id}
            type="button"
            data-testid={`waiting-person-${id}`}
            onClick={() => {
              if (isPractice) return
              turnOff()
              navigate(`${base}/check-ins/${id}`)
            }}
            className="flex min-h-24 items-center justify-between gap-3 rounded-card bg-surface px-4 py-3 sm-press"
          >
            <div className="flex items-center gap-3">
              <Pic id="person-arriving" size="md" />
              <Pic id="caretaker" size="sm" />
            </div>
            {room && <span className="sm-room-number">{room}</span>}
          </button>
        )
      })}
    </div>
  )
}
