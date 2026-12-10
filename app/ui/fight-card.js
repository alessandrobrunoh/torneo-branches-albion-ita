import Link from "next/link";
import { GuildMark } from "./guild.js";
import { StatusBadge } from "./badge.js";

// The whole card opens the fight. The winner reads brighter; the loser steps back.
// score: { home, away } or null. winnerId dims the other side. live: red outline.
export function FightCard({ href, home, away, score, winnerId, live = false, status, note }) {
  const side = (team, value) => {
    const dim = Boolean(winnerId) && team?.id !== winnerId;
    return <span className={`fight-side ${dim ? "is-dim" : ""}`}>
      <GuildMark team={team}/>
      <span className="fight-name">{team?.name ?? "Da definire"}</span>
      <span className={`fight-score ${value == null ? "is-empty" : ""}`}>{value ?? "–"}</span>
    </span>;
  };
  return <Link className={`fight-card ${live ? "is-live" : ""}`} href={href} prefetch={false}>
    {side(home, score?.home)}
    {side(away, score?.away)}
    {(status || note) && <span className="fight-foot">
      {status && <StatusBadge kind={status.kind}>{status.label}</StatusBadge>}
      {note && <span className="fight-note">{note}</span>}
    </span>}
  </Link>;
}
