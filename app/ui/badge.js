// Fight status from the kit: live (red dot), final (filled) or a date (outlined).
export function StatusBadge({ kind = "final", children }) {
  return <span className={`badge badge-${kind}`}>
    {kind === "live" && <span className="badge-dot" aria-hidden="true"/>}{children}
  </span>;
}
