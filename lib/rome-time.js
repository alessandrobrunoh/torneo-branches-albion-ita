// Organizers type fight times in Italian time ("2026-12-13T21:00" from a datetime-local field).
const parts = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Rome", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

// Returns the UTC instant for a wall-clock time in Europe/Rome, or null if the input is not valid.
export function romeLocalToDate(local) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local ?? "")) return null;
  const asUtc = new Date(`${local}:00Z`);
  if (!Number.isFinite(asUtc.getTime())) return null;
  const p = Object.fromEntries(parts.formatToParts(asUtc).map(({ type, value }) => [type, Number(value)]));
  const offset = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - asUtc.getTime();
  return new Date(asUtc.getTime() - offset);
}
