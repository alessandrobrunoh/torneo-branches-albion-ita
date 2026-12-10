import { getTournament, getViewer } from "@/lib/tournament";
import { confirmRoster } from "@/app/actions";
import { Notice } from "@/app/notice";
import "../league.css";

const dateLabel = (value) => value
  ? new Intl.DateTimeFormat("it-IT", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Rome" }).format(new Date(value))
  : "Data da definire";

export default async function Rounds({ searchParams }) {
  const [{ teams = [], matches = [], error }, viewer] = await Promise.all([getTournament(), getViewer()]);
  const rounds = [...new Set(matches.map((match) => match.round))].sort((a, b) => a - b);
  const teamName = (id) => teams.find((team) => team.id === id)?.name || "Da definire";
  return <div className="page">
    <p className="kicker">CALENDARIO UFFICIALE</p><h1 className="page-title">{viewer?.role === "captain" ? "Le tue partite" : "Le partite"}</h1>
    <p className="lede">Ogni gilda affronta tutte le altre. I risultati diventano ufficiali solo dopo la pubblicazione.</p>
    {error && <p className="notice">Impossibile caricare i dati del torneo.</p>}
    <Notice query={await searchParams}/>
    {!matches.length ? <div className="empty"><span>✦</span><h3>Calendario in preparazione</h3><p>Le partite appariranno qui quando saranno programmate.</p></div> : rounds.map((round) =>
      <section className="section" key={round}><div className="section-head"><h2>Round {round}</h2></div>
        <div className="match-list">{matches.filter((match) => match.round === round).map((match) => {
          const ownRoster = match.rosters?.find((roster) => roster.team_id === viewer?.teamId);
          const ownMatch = viewer?.role === "captain" && [match.home_id, match.away_id].includes(viewer.teamId);
          const day = value => new Date(value).toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
          const canSubmitRoster = ownMatch && !match.winner_id && (!match.scheduled_at || day(Date.now()) < day(match.scheduled_at));
          return <article className="match-row" key={match.id}>
            <span>{dateLabel(match.scheduled_at)}</span>
            <a href={`/fights/${match.id}`}><b>{teamName(match.home_id)} <small>VS</small> {teamName(match.away_id)}</b></a>
            <span>{match.winner_id ? `Vince ${teamName(match.winner_id)}` : ownMatch ? "La tua gilda" : "In programma"}</span>
            <a href={`/fights/${match.id}`} aria-label={`Dettagli: ${teamName(match.home_id)} contro ${teamName(match.away_id)}`}>→</a>
            {canSubmitRoster && <div className="roster-panel">
              <h3>Roster della tua gilda</h3>
              {ownRoster?.players?.length ? <p>{ownRoster.players.join(" · ")}</p> : <p>Inserisci da 10 a 20 giocatori, uno per riga.</p>}
              <form className="form-panel" action={confirmRoster}>
                <input type="hidden" name="match_id" value={match.id}/>
                <label htmlFor={`roster-${match.id}`}>Giocatori (10–20)</label>
                <textarea id={`roster-${match.id}`} name="roster" rows={8} required maxLength={1800}
                  defaultValue={ownRoster?.players?.join("\n") || ""} aria-describedby={`roster-help-${match.id}`}/>
                <small id={`roster-help-${match.id}`}>Usa i nomi esatti dei personaggi, uno per riga.</small>
                <button className="button" type="submit">Conferma roster</button>
              </form>
            </div>}
            {!canSubmitRoster && match.rosters?.length > 0 && <div className="roster-panel">
              <h3>Roster confermati</h3>{match.rosters.map((roster) => <p key={roster.team_id}><b>{teamName(roster.team_id)}:</b> {roster.players?.join(", ")}</p>)}
            </div>}
          </article>;
        })}</div>
      </section>)}
  </div>;
}
