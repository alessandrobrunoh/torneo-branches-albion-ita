import { getTournament } from "@/lib/tournament";
import { getStandings } from "@/lib/standings";
import Link from "next/link";

export default async function Guilds() {
  const { teams = [], matches = [], error } = await getTournament();
  const standings = await getStandings(teams, matches);
  return <div className="page"><p className="kicker">LE SFIDANTI</p><h1 className="page-title">Le gilde</h1>
    <p className="lede">Squadre e risultati ufficiali della stagione.</p>
    {error && <p className="notice">Dati non disponibili.</p>}
    {teams.length ? <div className="guild-grid">{standings.map(({ team, wins, losses, points, rank, killDiff }) =>
      <article className="guild-card" key={team.id}>
        <div className="guild-emblem" style={{ borderColor: team.color || "var(--line)", color: team.color || "var(--gold)" }}>{team.name?.slice(0, 1) || "✦"}</div>
        <span className="kicker">POSIZIONE {rank}</span><h2>{team.name}</h2>
        <p>Capitano: {team.captain || "Da definire"}</p><p>{wins} vittorie · {losses} sconfitte · {points} punti</p>
        <p>Differenza uccisioni: {killDiff ?? "—"}</p>
        <h3>Partite</h3>
        {matches.filter(match => [match.home_id,match.away_id].includes(team.id)).map(match => {
          const other = teams.find(other => other.id === (match.home_id === team.id ? match.away_id : match.home_id));
          return <div key={match.id}><Link prefetch={false} href={`/fights/${match.id}`}>T{match.round} · {other?.name} · {match.winner_id ? (match.winner_id === team.id ? "V" : "S") : "—"}</Link></div>;
        })}
      </article>)}</div> : <div className="empty"><span>✦</span><h3>Nessuna gilda iscritta</h3><p>Le squadre partecipanti verranno mostrate qui.</p></div>}
  </div>;
}
