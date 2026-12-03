/** The saved tick: the green circle grows in, the ring draws round, then the tick draws itself. */
export function SavedMark({ label = 'Saved' }: { label?: string }) {
  return (
    <svg viewBox="0 0 120 120" className="size-20" role="img" aria-label={label}>
      <circle className="sm-mark-fill" cx="60" cy="60" r="54" fill="var(--sm-ok-bg)" />
      <circle
        className="sm-mark-ring"
        cx="60"
        cy="60"
        r="54"
        fill="none"
        stroke="var(--sm-ok)"
        strokeWidth="6"
        strokeLinecap="round"
        pathLength={1}
        transform="rotate(-90 60 60)"
      />
      <path
        className="sm-mark-check"
        d="M37 62 L53 77 L84 45"
        fill="none"
        stroke="var(--sm-ok)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
      />
    </svg>
  )
}
