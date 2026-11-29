import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, BedDouble, Clock, DoorOpen, MessageSquareWarning, Search, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { apiClient } from '@/api/client'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/misc'
import { Sheet } from '@/components/ui/sheet'
import { useAuth } from '@/features/auth/AuthContext'
import { useComplaintsQuery } from '@/features/complaints/api'
import { isHomeReport, useHomeQuery } from '@/features/home/api'
import { useBoards } from '@/features/home/useBoards'
import { useOrgId, usePropertiesQuery } from '@/features/properties/api'
import { cn } from '@/lib/utils'
import { type Base, destinationsFor, shortcutsFor } from './destinations'
import { highlightParts, matchScore, queryWords } from './match'
import { OPEN_SEARCH_EVENT, openSearch } from './openSearch'

type Group = 'Residents' | 'Rooms' | 'Go to' | 'Complaints'
type Kind = 'resident' | 'room' | 'bed' | 'complaint' | 'page'
type Tone = 'warning' | 'success' | 'neutral' | 'danger'

interface Result {
  key: string
  group: Group
  kind: Kind
  title: string
  meta: string
  to: string
  score: number
  badge?: { text: string; tone: Tone }
}

/** What a recent pick keeps (no scores or icons: those are rebuilt from the kind). */
type Recent = Pick<Result, 'key' | 'kind' | 'title' | 'meta' | 'to'>

const GROUP_ORDER: Group[] = ['Residents', 'Rooms', 'Go to', 'Complaints']
const GROUP_LIMIT: Record<Group, number> = { Residents: 8, Rooms: 5, 'Go to': 4, Complaints: 5 }
const RECENT_MAX = 6

const BED_STATUS: Record<string, { text: string; tone: Tone }> = {
  on_notice: { text: 'On notice', tone: 'warning' },
  reserved: { text: 'Reserved', tone: 'neutral' },
}

/* ---------- recent picks (this device, per user) ---------- */

function recentKey(userId: string | undefined) {
  return `pgcrm_recent_search_${userId ?? 'anon'}`
}

function readRecent(userId: string | undefined): Recent[] {
  try {
    const raw = window.localStorage.getItem(recentKey(userId))
    const list = raw ? (JSON.parse(raw) as Recent[]) : []
    return Array.isArray(list) ? list.filter((r) => r && typeof r.to === 'string' && typeof r.title === 'string') : []
  } catch {
    return []
  }
}

function writeRecent(userId: string | undefined, list: Recent[]) {
  try {
    if (list.length === 0) window.localStorage.removeItem(recentKey(userId))
    else window.localStorage.setItem(recentKey(userId), JSON.stringify(list.slice(0, RECENT_MAX)))
  } catch {
    // Storage blocked: recents just are not kept.
  }
}

/* ---------- entry points ---------- */

/** Search icon for the top bar. Ctrl/Cmd+K or "/" opens it on a keyboard; so does the home screen's search bar,
 * which is why the icon can be hidden there (`showIcon`) while search itself stays available. */
export function SearchButton({ base, showIcon = true }: { base: Base; showIcon?: boolean }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault()
        setOpen(true)
      }
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen)
    }
  }, [])

  return (
    <>
      {showIcon && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Search residents, rooms and complaints"
          title="Search (Ctrl+K)"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink active:bg-surface-2 [&_svg]:size-5"
        >
          <Search aria-hidden="true" />
        </button>
      )}
      {open && <SearchSheet base={base} onClose={() => setOpen(false)} />}
    </>
  )
}

/** A search field on the home screen that opens search: easier to find and reach than the icon in the corner. */
export function SearchBar({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={openSearch}
      className={cn(
        'flex h-12 w-full items-center gap-3 rounded-full border border-line-strong bg-surface px-4 text-left shadow-xs transition-colors hover:bg-surface-2 active:bg-surface-2',
        className,
      )}
    >
      <Search className="size-5 shrink-0 text-muted" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-[15px] text-subtle">Search name, phone or room</span>
    </button>
  )
}

/* ---------- the sheet ---------- */

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms)
    return () => window.clearTimeout(t)
  }, [value, ms])
  return v
}

function SearchSheet({ base, onClose }: { base: Base; onClose: () => void }) {
  const navigate = useNavigate()
  const { session } = useAuth()
  const userId = session?.me.id
  const orgId = useOrgId()
  const properties = usePropertiesQuery()
  const props = useMemo(() => (Array.isArray(properties.data) ? properties.data : []), [properties.data])
  const { boards, isLoading } = useBoards(orgId, props)
  const complaints = useComplaintsQuery()
  const home = useHomeQuery()
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const [recent, setRecent] = useState<Recent[]>(() => readRecent(userId))
  const listRef = useRef<HTMLDivElement>(null)
  const multi = props.length > 1
  const words = useMemo(() => queryWords(q), [q])

  // The server adds what the bed board cannot: phone numbers and residents who have moved out.
  const term = useDebounced(words.join(' '), 200)
  const serverResidents = useQuery({
    queryKey: ['search-residents', orgId, term],
    enabled: Boolean(orgId) && term.length >= 2,
    retry: false,
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/residents', {
        params: { query: { q: term, status: 'all', limit: 12 }, header: { 'x-org-id': orgId } },
      })
      return data ?? []
    },
  })

  const serverData = serverResidents.data
  const results = useMemo<Result[]>(() => {
    if (words.length === 0) return []
    const out: Result[] = []
    const seenResidents = new Set<string>()

    for (const board of boards) {
      const where = multi ? `${board.property.name} · ` : ''
      for (const room of board.rooms) {
        const free = room.beds.filter((b) => b.is_active && b.status === 'vacant')
        const roomScore = matchScore(words, {
          primary: `Room ${room.label}`,
          secondary: [
            multi ? board.property.name : '',
            room.floor != null ? `floor ${room.floor}` : '',
            room.is_ac ? 'ac' : 'non-ac',
            free.length > 0 ? 'vacant free empty' : 'full',
          ].join(' '),
        })
        if (roomScore > 0) {
          out.push({
            key: `room-${room.id}`,
            group: 'Rooms',
            kind: 'room',
            title: `Room ${room.label}`,
            meta: `${where}${room.sharing}-sharing · ${room.is_ac ? 'AC' : 'Non-AC'}${room.floor != null ? ` · Floor ${room.floor}` : ''}`,
            to: `${base}/beds?property=${board.property.id}&room=${room.id}`,
            score: roomScore,
            badge: free.length > 0 ? { text: `${free.length} free`, tone: 'success' } : { text: 'Full', tone: 'neutral' },
          })
        }
        for (const bed of room.beds) {
          const resident = bed.stay?.resident
          if (resident) {
            const score = matchScore(words, {
              primary: resident.full_name,
              secondary: `${bed.label} ${room.label} ${multi ? board.property.name : ''}`,
            })
            if (score > 0) {
              seenResidents.add(resident.id)
              out.push({
                key: `res-${resident.id}`,
                group: 'Residents',
                kind: 'resident',
                title: resident.full_name,
                meta: `${where}${bed.label} · Room ${room.label}`,
                to: `${base}/residents/${resident.id}`,
                score,
                badge: BED_STATUS[bed.status],
              })
            }
          } else if (bed.is_active && bed.status === 'vacant') {
            // A free bed typed by its label ("102-B").
            const score = matchScore(words, { primary: bed.label })
            if (score > 0 && words.some((w) => /\d/.test(w))) {
              out.push({
                key: `bed-${bed.id}`,
                group: 'Rooms',
                kind: 'bed',
                title: `Bed ${bed.label}`,
                meta: `${where}Room ${room.label} · ${room.is_ac ? 'AC' : 'Non-AC'}`,
                to: `${base}/beds?property=${board.property.id}&room=${room.id}`,
                score: score + 1,
                badge: { text: 'Free', tone: 'success' },
              })
            }
          }
        }
      }
    }

    // Server hits for the words on screen: phone matches and past residents.
    const serverRows = term === words.join(' ') && Array.isArray(serverData) ? serverData : []
    const showPhone = words.some((w) => /^\d{4,}$/.test(w))
    for (const r of serverRows) {
      if (seenResidents.has(r.id)) {
        if (showPhone) {
          const hit = out.find((x) => x.key === `res-${r.id}`)
          if (hit) hit.meta = `${hit.meta} · ${r.phone}`
        }
        continue
      }
      seenResidents.add(r.id)
      const where = multi ? `${r.property_name} · ` : ''
      const place = r.bed_label ? `${r.bed_label} · Room ${r.room_label}` : 'Moved out'
      out.push({
        key: `res-${r.id}`,
        group: 'Residents',
        kind: 'resident',
        title: r.full_name,
        meta: `${where}${place}${showPhone || !r.bed_label ? ` · ${r.phone}` : ''}`,
        to: `${base}/residents/${r.id}`,
        score: Math.max(matchScore(words, { primary: r.full_name, phone: r.phone }), 1) - (r.stay_id ? 0 : 0.5),
        badge: r.stay_id ? (r.stay_status === 'on_notice' ? BED_STATUS.on_notice : undefined) : { text: 'Moved out', tone: 'neutral' },
      })
    }

    for (const d of destinationsFor(base)) {
      const score = matchScore(words, { primary: d.label, secondary: d.keywords })
      if (score > 0) {
        out.push({ key: `page-${d.to}`, group: 'Go to', kind: 'page', title: d.label, meta: d.hint, to: d.to, score })
      }
    }

    for (const c of Array.isArray(complaints.data) ? complaints.data : []) {
      if (c.status === 'resolved') continue
      const score = matchScore(words, {
        primary: c.title,
        secondary: [c.resident_name, c.bed_label, c.room_label, multi ? c.property_name : ''].filter(Boolean).join(' '),
      })
      if (score > 0) {
        out.push({
          key: `cmp-${c.id}`,
          group: 'Complaints',
          kind: 'complaint',
          title: c.title,
          meta: [multi ? c.property_name : null, c.bed_label ?? c.room_label, c.resident_name].filter(Boolean).join(' · ') || 'Common area',
          to: `${base}/complaints`,
          score,
          badge: c.priority === 'urgent' ? { text: 'Urgent', tone: 'danger' } : undefined,
        })
      }
    }
    return out
  }, [words, term, boards, serverData, complaints.data, base, multi])

  // Groups ordered by their best match, so "rent" shows pages first and "sid" shows residents first.
  const groups = useMemo(() => {
    return GROUP_ORDER.map((g) => {
      const items = results
        .filter((r) => r.group === g)
        .sort((a, b) => b.score - a.score)
        .slice(0, GROUP_LIMIT[g])
      return { g, items, best: items[0]?.score ?? 0 }
    })
      .filter((x) => x.items.length > 0)
      .sort((a, b) => b.best - a.best || GROUP_ORDER.indexOf(a.g) - GROUP_ORDER.indexOf(b.g))
      .map((x, i, all) => ({ ...x, start: all.slice(0, i).reduce((n, y) => n + y.items.length, 0) }))
  }, [results])

  const flat = useMemo(() => groups.flatMap((x) => x.items), [groups])
  const recentShown = words.length === 0 ? recent : []
  const selectable: Recent[] = words.length === 0 ? recentShown : flat

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })
  }, [active])

  const go = (r: Recent) => {
    const entry: Recent = { key: r.key, kind: r.kind, title: r.title, meta: r.meta, to: r.to }
    const next = [entry, ...recent.filter((x) => x.key !== r.key)].slice(0, RECENT_MAX)
    writeRecent(userId, next)
    onClose()
    navigate(r.to)
  }

  const clearRecent = () => {
    writeRecent(userId, [])
    setRecent([])
  }

  const homeReport = isHomeReport(home.data) ? home.data : null
  const shortcuts = shortcutsFor(base, homeReport)
  const searchingServer = serverResidents.isFetching && term.length >= 2

  const renderRow = (r: Recent & { badge?: Result['badge'] }, i: number) => (
    <button
      key={r.key}
      id={`search-opt-${i}`}
      type="button"
      role="option"
      aria-selected={i === active}
      aria-label={[r.title, r.meta, r.badge?.text].filter(Boolean).join(', ')}
      onMouseMove={() => setActive(i)}
      onClick={() => go(r)}
      className={cn(
        'flex min-h-14 w-full items-center gap-3 rounded-control px-2 py-2 text-left transition-colors',
        i === active ? 'bg-surface-2' : 'hover:bg-surface-2 active:bg-surface-2',
      )}
    >
      <Leading kind={r.kind} title={r.title} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium text-ink">
          <Highlight text={r.title} words={words} />
        </span>
        <span className="block truncate text-[12.5px] text-muted">{r.meta}</span>
      </span>
      {r.badge && <Badge tone={r.badge.tone}>{r.badge.text}</Badge>}
    </button>
  )

  return (
    <Sheet
      open
      onClose={onClose}
      title="Search"
      ariaLabel="Search"
      className="h-[calc(92dvh-var(--kb-inset,0px))] sm:h-[min(640px,85dvh)]"
    >
      <div className="flex flex-col gap-4">
        <div className="sticky top-0 z-10 -mx-1 bg-surface px-1 pb-1">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              autoFocus
              type="search"
              inputMode="search"
              enterKeyHint="go"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              role="combobox"
              aria-expanded={selectable.length > 0}
              aria-controls="search-results"
              aria-activedescendant={selectable[active] ? `search-opt-${active}` : undefined}
              aria-label="Search residents, rooms and complaints"
              placeholder="Name, phone, room or page"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setActive(0)
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setActive((a) => Math.min(a + 1, selectable.length - 1))
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setActive((a) => Math.max(a - 1, 0))
                } else if (e.key === 'Enter' && selectable[active]) {
                  e.preventDefault()
                  go(selectable[active])
                }
              }}
              className="h-12 w-full appearance-none rounded-full border border-line-strong bg-surface-2 pl-11 pr-11 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-cancel-button]:hidden text-[16px] text-ink placeholder:text-subtle focus:border-ink focus:bg-surface focus:outline-none"
            />
            {q && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQ('')
                  setActive(0)
                }}
                className="absolute right-1 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-surface"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {words.length === 0 ? (
          <div className="flex flex-col gap-5">
            <section aria-label="Shortcuts" className="flex flex-col gap-2">
              <GroupTitle>Jump to</GroupTitle>
              <div className="flex flex-wrap gap-2">
                {shortcuts.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => {
                      onClose()
                      navigate(s.to)
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-chip border border-line-strong bg-surface px-3.5 text-[13.5px] font-medium text-ink transition-colors hover:bg-surface-2 active:scale-[0.98] pointer-coarse:h-11"
                  >
                    {s.label}
                    {s.count != null && (
                      <span
                        className={cn(
                          'min-w-5 rounded-full px-1.5 text-center text-[12px] font-semibold tabular-nums',
                          s.count > 0 ? 'bg-ink text-surface' : 'bg-surface-2 text-muted',
                        )}
                      >
                        {s.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </section>

            {recentShown.length > 0 ? (
              <section aria-label="Recent" className="flex flex-col gap-1">
                <div className="flex items-center justify-between px-1">
                  <GroupTitle>Recent</GroupTitle>
                  <button type="button" onClick={clearRecent} className="text-[12.5px] font-medium text-muted hover:text-ink">
                    Clear
                  </button>
                </div>
                <div role="listbox" id="search-results" aria-label="Recent" ref={listRef}>
                  {recentShown.map((r, i) => renderRow(r, i))}
                </div>
              </section>
            ) : (
              <section aria-label="Try" className="flex flex-col gap-2">
                <GroupTitle>Try typing</GroupTitle>
                <ul className="flex flex-col gap-2 px-1 text-[13.5px] text-muted">
                  <li>Part of a name, any order: <Example onPick={setQ}>sid jain</Example></li>
                  <li>The last digits of a phone: <Example onPick={setQ}>43210</Example></li>
                  <li>A room or bed: <Example onPick={setQ}>102</Example> <Example onPick={setQ}>102-B</Example></li>
                  <li>
                    What you want to do: <Example onPick={setQ}>rent</Example> <Example onPick={setQ}>vacant</Example>{' '}
                    <Example onPick={setQ}>expense</Example>
                  </li>
                </ul>
              </section>
            )}
          </div>
        ) : flat.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-4 py-8 text-center">
            <p className="text-[15px] font-medium text-ink">
              {isLoading || searchingServer ? 'Searching…' : `Nothing matches “${q.trim()}”.`}
            </p>
            {!isLoading && !searchingServer && (
              <p className="text-[13.5px] text-muted">Try fewer letters, a room number, or the last digits of a phone.</p>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4" role="listbox" id="search-results" aria-label="Search results" ref={listRef}>
            {groups.map(({ g, items, start }) => (
              <section key={g} aria-label={g} className="flex flex-col gap-1">
                <GroupTitle>{g}</GroupTitle>
                {items.map((r, i) => renderRow(r, start + i))}
              </section>
            ))}
            {searchingServer && <p className="px-1 text-[12.5px] text-subtle">Checking phone numbers and past residents…</p>}
          </div>
        )}
      </div>
    </Sheet>
  )
}

function GroupTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="px-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-subtle">{children}</h3>
}

/** A sample search; tapping it searches for it. */
function Example({ children, onPick }: { children: string; onPick: (q: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPick(children)}
      className="rounded-md bg-surface-2 px-2 py-1 text-[12.5px] font-medium text-ink hover:bg-line active:scale-[0.97]"
    >
      {children}
    </button>
  )
}

function Highlight({ text, words }: { text: string; words: string[] }) {
  return (
    <>
      {highlightParts(text, words).map((p, i) =>
        p.hit ? (
          <mark key={i} className="bg-transparent font-bold text-ink underline decoration-[var(--brand)] decoration-2 underline-offset-2">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  )
}

function Leading({ kind, title }: { kind: Kind; title: string }) {
  if (kind === 'resident') return <Avatar name={title} />
  const icon =
    kind === 'room' ? <DoorOpen /> : kind === 'bed' ? <BedDouble /> : kind === 'complaint' ? <MessageSquareWarning /> : kind === 'page' ? <ArrowUpRight /> : <Clock />
  return (
    <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-ink [&_svg]:size-[18px]">
      {icon}
    </span>
  )
}
