import Link from "next/link";
import { getTournament } from "@/lib/tournament";
import { getStandings, totalsForMatch } from "@/lib/standings";
import "./league.css";

const dateLabel = value => value ? new Date(value).toLocaleString("it-IT", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Rome",
}) : "Data da definire";

function Guild({ team }) {
  return <span className="guild-label"><span className="guild-mark" style={{ "--guild": team?.color }}>
    {team?.name[0] ?? "?"}
  </span>{team?.name ?? "Da definire"}</span>;
}

export default async function Home() {
  const { teams, matches, error } = await getTournament();
  const byId = new Map(teams.map(team => [team.id,team]));
  const open = matches.filter(match => !match.winner_id);
  const featured = open.find(match => match.boards.length) ?? open[0] ?? matches.at(-1);
  const home = byId.get(featured?.home_id);
  const away = byId.get(featured?.away_id);
  const [standings, featuredTotals] = await Promise.all([
    getStandings(teams,matches),
    featured && totalsForMatch(featured.boards,home,away),
  ]);
  const score = featuredTotals?.score;
  return <div className="page">
    <p className="kicker">Italian Tournament · ALBION ONLINE</p>
    <h1 className="page-title">{featured ? `Turno ${featured.round}` : "Italian Tournament"}</h1>
    <p className="lede">Cinque gilde, una partita per ogni coppia. Chi fa più punti in cinque turni conquista la corona.</p>
    {error && <p className="notice" role="alert">Dati del torneo momentaneamente non disponibili.</p>}
    <div className="overview-grid">
      <section className="league-panel">
        <div className="panel-title"><h2>{featured?.winner_id ? "Ultimo risultato" : "Partita in evidenza"}</h2>
          {featured && <span className="status-tag">{featured.winner_id ? "Finale" : featured.boards.length ? "Board collegate" : dateLabel(featured.scheduled_at)}</span>}
        </div>
        {featured ? <>
          <div className="feature-score"><Guild team={home}/><strong>{score ? `${score.home} – ${score.away}` : "–"}</strong><Guild team={away}/></div>
          <Link className="button small secondary" href={`/fights/${featured.id}`} prefetch={false}>Vedi partita →</Link>
        </> : <div className="empty compact">Nessuna partita è stata ancora programmata.</div>}
      </section>
      <section className="league-panel">
        <div className="panel-title"><h2>Classifica</h2><span className="muted">3 punti per vittoria</span></div>
        {standings.length ? <div className="table-wrap standing-table"><table>
          <thead><tr><th>#</th><th>Gilda</th><th>V–S</th><th>Diff.</th><th>PT</th></tr></thead>
          <tbody>{standings.map(row => <tr key={row.team.id}><td>{row.rank}</td><td><Guild team={row.team}/></td>
            <td>{row.wins}–{row.losses}</td><td>{row.killDiff ?? "—"}</td><td>{row.points}</td></tr>)}</tbody>
        </table></div> : <div className="empty compact">La classifica apparirà quando saranno iscritte le gilde.</div>}
      </section>
    </div>
    <section className="section">
      <div className="panel-title"><h2>Calendario</h2><Link href="/rounds">Tutti i turni →</Link></div>
      <div className="turn-strip">{[1,2,3,4,5].map(round => <article className="league-panel turn-card" key={round}>
        <h3>Turno {round}</h3>
        {matches.some(match => match.round === round) ? matches.filter(match => match.round === round).map(match =>
          <Link href={`/fights/${match.id}`} prefetch={false} key={match.id}>{byId.get(match.home_id)?.name} — {byId.get(match.away_id)?.name}</Link>
        ) : <p className="muted">Da programmare</p>}
      </article>)}</div>
    </section>
  </div>;
}
