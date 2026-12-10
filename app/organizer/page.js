import Link from "next/link";
import { redirect } from "next/navigation";
import { getTournament, getViewer } from "../../lib/tournament.js";
import { createAccount, createMatch, createTeam } from "../actions.js";
import { Notice } from "../notice.js";

export default async function Organizer({ searchParams }) {
  const viewer = await getViewer();
  if (viewer?.role !== "organizer") redirect("/login");
  const { teams, matches, error } = await getTournament();
  const name = id => teams.find(team => team.id === id)?.name ?? "—";
  const options = teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>);
  return <div className="page">
    <p className="kicker">AREA RISERVATA</p>
    <h1 className="page-title">Organizzazione</h1>
    <p className="lede">{viewer.email}</p>
    <Notice query={await searchParams}/>
    {error && <p className="notice error" role="alert">Impossibile caricare i dati del torneo.</p>}
    <div className="management-grid">
      <form className="form-panel" action={createTeam}>
        <h2>Registra una squadra</h2>
        <label>Nome esatto della gilda in Albion<input name="name" required maxLength={80}/></label>
        <label>Nome del capitano<input name="captain" maxLength={80}/></label>
        <label>Colore<input type="color" name="color" defaultValue="#C84B3B"/></label>
        <button className="button" disabled={teams.length >= 5}>Registra</button>
      </form>
      <form className="form-panel" action={createAccount}>
        <h2>Crea un account</h2>
        <label>Email<input name="email" type="email" required autoComplete="off"/></label>
        <label>Password iniziale<input name="password" type="password" required minLength={12} autoComplete="new-password"/></label>
        <label>Ruolo<select name="role"><option value="captain">Capitano</option><option value="organizer">Organizzatore</option></select></label>
        <label>Squadra (per il capitano)<select name="team_id"><option value="">Seleziona</option>{options}</select></label>
        <button className="button">Crea account</button>
      </form>
      <form className="form-panel" action={createMatch}>
        <h2>Programma una partita</h2>
        <label>Turno<input name="round" type="number" min={1} max={5} defaultValue={1} required/></label>
        <label>Prima squadra<select name="home_id" required defaultValue=""><option value="" disabled>Seleziona</option>{options}</select></label>
        <label>Seconda squadra<select name="away_id" required defaultValue=""><option value="" disabled>Seleziona</option>{options}</select></label>
        <label>Data e ora (UTC)<input name="scheduled_at" type="datetime-local"/></label>
        <button className="button" disabled={teams.length < 2}>Programma</button>
      </form>
    </div>
    <h2>Gestisci le partite</h2>
    {matches.length ? <div className="match-list">{matches.map(match => <Link className="match-row" key={match.id} href={`/fights/${match.id}`}>
      <span>TURNO {match.round}</span><b>{name(match.home_id)} — {name(match.away_id)}</b>
      <span>{match.winner_id ? "Pubblicata" : match.report_conflict ? "Esiti discordanti" : match.report_winner_id ? "Da convalidare" : "In attesa"}</span><span aria-hidden="true">→</span>
    </Link>)}</div> : <p className="empty compact">Registra le squadre e programma la prima partita per collegare le board.</p>}
  </div>;
}
