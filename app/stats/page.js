import { getTournament } from "@/lib/tournament";
import { getStandings } from "@/lib/standings";

export default async function Stats({ searchParams }) {
  const { teams = [], matches = [], error } = await getTournament();
  const { round } = await searchParams;
  const chosen = ["1","2","3","4","5"].includes(round) ? Number(round) : null;
  const included = chosen ? matches.filter(match => match.round === chosen) : matches;
  const standings = await getStandings(teams, included);
  const published = included.filter(match => match.winner_id);
  return <div className="page">
    <p className="kicker">NUMERI DEL TORNEO</p><h1 className="page-title">Statistiche</h1>
    <p className="lede">Vittorie e punti si basano sui risultati pubblicati. I dati di battaglia compaiono solo quando verificati.</p>
    {error && <p className="notice">Impossibile caricare le statistiche.</p>}
    <nav className="pagination" aria-label="Filtra le statistiche per turno">
      {[null,1,2,3,4,5].map(option => <a key={option ?? "all"} className="button small secondary" aria-current={option === chosen ? "page" : undefined} href={option ? `/stats?round=${option}` : "/stats"}>{option ? `Turno ${option}` : "Stagione"}</a>)}
    </nav>
    <div className="stats-strip"><div><b>{teams.length || "—"}</b><span>Gilde</span></div><div><b>{published.length}</b><span>Risultati pubblicati</span></div><div><b>{included.length - published.length}</b><span>Partite senza esito pubblicato</span></div><div><b>3</b><span>Punti per vittoria</span></div></div>
    <section className="section"><div className="section-head"><div><p className="kicker">RISULTATI UFFICIALI</p><h2>Classifica</h2></div></div>
      {standings.length ? <div className="table-wrap"><table><thead><tr><th>Pos.</th><th>Gilda</th><th>Vittorie</th><th>Sconfitte</th><th>Uccisioni</th><th>Diff. uccisioni</th><th>Punti</th></tr></thead><tbody>{standings.map(row => <tr key={row.team.id}><td className="muted">{row.rank}</td><td><span className="team-dot" style={{ background: row.team.color }}/>{row.team.name}</td><td>{row.wins}</td><td>{row.losses}</td><td>{row.missing ? "—" : row.killsFor}</td><td>{row.killDiff ?? "—"}</td><td>{row.points}</td></tr>)}</tbody></table></div> : <div className="empty">La classifica sarà disponibile quando il torneo verrà configurato.</div>}
      <p className="muted">La differenza uccisioni è disponibile quando tutte le board delle partite concluse sono leggibili e i nomi delle gilde coincidono con Albion.</p>
    </section>
  </div>;
}
