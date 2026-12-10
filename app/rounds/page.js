import Link from "next/link";
import { Moon } from "lucide-react";
import { getTournament, getViewer } from "@/lib/tournament";
import { totalsForMatch } from "@/lib/standings";
import { guildShort } from "@/lib/guild";
import {
  boardsLabel, byKickoff, clock, currentRound, isToday, matchStatus, numberWord, restingTeams, romeDay,
  rosterDeadline, roundMatches, roundPhase, roundStart, shortDate, weekday,
} from "@/lib/schedule";
import { confirmRoster } from "@/app/actions";
import { Notice } from "@/app/notice";
import { GuildMark } from "@/app/ui/guild";
import { StatusBadge } from "@/app/ui/badge";
import { Dialog } from "@/app/ui/dialog";
import { Field } from "@/app/ui/field";
import "./rounds.css";

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);
const deadlineLabel = match => match.scheduled_at ? `${shortDate(rosterDeadline(match.scheduled_at))}, 23:59` : null;

async function loadScores(matches, byId) {
  const entries = await Promise.all(matches.filter(match => match.boards.length).map(async match => {
    const { score } = await totalsForMatch(match.boards, byId.get(match.home_id), byId.get(match.away_id));
    return [match.id, score];
  }));
  return new Map(entries.filter(([, score]) => score));
}

// The roster form from the existing server action, in the kit dialog: one name per line, 10–20 names.
function RosterDialog({ match, roster, opponent, trigger, variant = "primary", icon }) {
  const deadline = deadlineLabel(match);
  return <Dialog trigger={trigger} variant={variant} icon={icon} title="Conferma il roster"
    text={`Turno ${match.round} contro ${opponent?.name ?? "da definire"}. Da 10 a 20 giocatori, uno per riga${deadline ? `, entro ${deadline}` : ""}.`}>
    <form action={confirmRoster}>
      <input type="hidden" name="match_id" value={match.id}/>
      <Field as="textarea" name="roster" label="Giocatori (10–20)" rows={10} required maxLength={1800}
        defaultValue={roster?.players?.join("\n") ?? ""} help="Usa i nomi esatti dei personaggi, uno per riga."/>
      <div className="dialog-actions">
        <button type="button" className="btn btn-ghost" data-dialog-close>Annulla</button>
        <button type="submit" className="btn btn-primary">Conferma roster</button>
      </div>
    </form>
  </Dialog>;
}

// Confirmed rosters, read-only once the deadline has passed.
function RostersDialog({ match, byId }) {
  return <Dialog trigger="Vedi roster" variant="ghost" title="Roster confermati"
    text={`Turno ${match.round}: ${byId.get(match.home_id)?.name ?? "Da definire"} contro ${byId.get(match.away_id)?.name ?? "da definire"}.`}>
    <div className="rnd-rosters">
      {match.rosters.map(roster => <div key={roster.team_id}>
        <h3 className="rnd-rosters-team">{byId.get(roster.team_id)?.name ?? "Squadra"} <span>{roster.players.length} giocatori</span></h3>
        <p className="rnd-rosters-list">{roster.players.join(", ")}</p>
      </div>)}
    </div>
    <div className="dialog-actions"><button type="button" className="btn btn-secondary" data-dialog-close>Chiudi</button></div>
  </Dialog>;
}

function Side({ team, dim, end = false }) {
  return <span className={`rnd-side ${end ? "is-end" : ""} ${dim ? "is-dim" : ""}`}>
    <GuildMark team={team} size={36}/>
    <span className="rnd-side-name">{team ? guildShort(team.name) : "Da definire"}</span>
  </span>;
}

function Score({ score, status, winnerId, match }) {
  if (!score) return <span className="rnd-score">
    {status === "scheduled" ? <span className="rnd-versus">vs</span> : <span className="rnd-score-dash">–</span>}
  </span>;
  const tone = id => winnerId && winnerId !== id ? "is-dim" : "";
  return <span className="rnd-score">
    <span className={`rnd-score-value ${tone(match.home_id)}`}>{score.home}</span>
    <span className="rnd-score-dash" aria-hidden="true">–</span>
    <span className={`rnd-score-value ${tone(match.away_id)}`}>{score.away}</span>
  </span>;
}

export default async function Rounds({ searchParams }) {
  const [{ teams = [], matches = [], error }, viewer, query] = await Promise.all([getTournament(), getViewer(), searchParams]);
  const byId = new Map(teams.map(team => [team.id, team]));
  const scores = await loadScores(matches, byId);
  const now = Date.now();
  const rounds = [...new Set(matches.map(match => match.round))].sort((a, b) => a - b);
  const current = currentRound(matches);

  const captain = viewer?.role === "captain" && viewer.teamId ? byId.get(viewer.teamId) ?? null : null;
  const isOwn = match => Boolean(captain) && [match.home_id, match.away_id].includes(captain.id);
  const ownRoster = match => match.rosters?.find(roster => roster.team_id === captain?.id);
  // Same rule as confirmRoster in the store: open until the day of the fight.
  const canSubmitRoster = match => isOwn(match) && !match.winner_id && (!match.scheduled_at || romeDay(now) < romeDay(match.scheduled_at));
  const opponentOf = match => byId.get(match.home_id === captain?.id ? match.away_id : match.home_id);
  const nextRoster = captain ? [...matches].sort(byKickoff).find(canSubmitRoster) : null;
  const nextMissing = nextRoster && !ownRoster(nextRoster)?.players?.length;

  const perRound = Math.max(0, ...rounds.map(round => roundMatches(matches, round).length));
  const oneResting = rounds.length > 0 && rounds.every(round => restingTeams(teams, matches, round).length === 1);
  const subtitle = captain
    ? `Le partite di ${captain.name} sono evidenziate.${nextMissing && nextRoster.scheduled_at ? ` Conferma il roster entro ${weekday(rosterDeadline(nextRoster.scheduled_at))} 23:59.` : ""}`
    : matches.length
      ? `${capitalize(numberWord(matches.length))} ${matches.length === 1 ? "partita" : "partite"} in ${numberWord(rounds.length)} ${rounds.length === 1 ? "turno" : "turni"}.`
        + (oneResting ? ` In ogni turno si giocano ${numberWord(perRound)} partite mentre una gilda riposa.` : "")
      : "Il calendario apparirà qui quando l’organizzatore avrà programmato le partite.";

  return <div className="page rnd">
    <header className="page-head rnd-head">
      <div className="page-head-text">
        <h1 className="page-title">{captain ? "Le tue partite" : "Turni"}</h1>
        <p className="page-subtitle">{subtitle}</p>
      </div>
      {nextRoster && <div className="rnd-callout">
        <div className="rnd-callout-text">
          <p className="rnd-callout-title">{nextMissing ? "Roster non confermato" : "Roster confermato"}</p>
          <p className="rnd-callout-note">
            Turno {nextRoster.round} contro {opponentOf(nextRoster)?.name ?? "da definire"}
            {nextRoster.scheduled_at ? `, ${shortDate(nextRoster.scheduled_at)} alle ${clock(nextRoster.scheduled_at)}` : ""}
            {!nextMissing && `: ${ownRoster(nextRoster).players.length} giocatori`}
          </p>
        </div>
        <RosterDialog match={nextRoster} roster={ownRoster(nextRoster)} opponent={opponentOf(nextRoster)}
          trigger={nextMissing ? "Conferma roster" : "Modifica roster"} variant={nextMissing ? "primary" : "secondary"}
          icon={nextMissing ? "users" : "pencil"}/>
      </div>}
    </header>
    {error && <p className="toast is-error" role="alert">Impossibile caricare i dati del torneo.</p>}
    <Notice query={query}/>

    {!matches.length ? <div className="empty-state">
      <h2>Calendario in preparazione</h2>
      <p>Le partite appariranno qui quando saranno programmate.</p>
    </div> : <div className="rnd-list">
      {rounds.map(round => {
        const fights = roundMatches(matches, round);
        const start = roundStart(matches, round);
        const tonight = fights.some(match => isToday(match.scheduled_at, now));
        const resting = restingTeams(teams, matches, round);
        const ownRest = captain && resting.some(team => team.id === captain.id);
        return <section className={`rnd-row is-${roundPhase(round, current)}`} key={round} aria-labelledby={`rnd-${round}`}>
          <div className="rnd-label">
            <h2 className="rnd-name" id={`rnd-${round}`}>Turno {round}</h2>
            <p className="rnd-date">{tonight ? "Stasera" : shortDate(start) ?? "Da definire"}</p>
            {resting.length > 0 && <p className={`rnd-rest ${ownRest ? "is-own" : ""}`}>
              <Moon size={16} strokeWidth={2} aria-hidden="true"/>
              <span>{resting.map(team => guildShort(team.name)).join(", ")} a riposo</span>
            </p>}
          </div>
          <div className="rnd-fights">
            {fights.map(match => {
              const home = byId.get(match.home_id);
              const away = byId.get(match.away_id);
              const status = matchStatus(match, now);
              const own = isOwn(match);
              const sameDay = !start || !match.scheduled_at || romeDay(match.scheduled_at) === romeDay(start);
              const open = canSubmitRoster(match);
              const roster = ownRoster(match);
              const className = ["rnd-card", status === "live" && "is-live", own && "is-own", captain && !own && "is-other"].filter(Boolean).join(" ");
              return <article className={className} key={match.id}>
                <Side team={home} dim={Boolean(match.winner_id) && match.winner_id !== home?.id}/>
                <Score score={scores.get(match.id)} status={status} winnerId={match.winner_id} match={match}/>
                <Side team={away} dim={Boolean(match.winner_id) && match.winner_id !== away?.id} end/>
                <div className="rnd-meta">
                  {open ? <>
                    <RosterDialog match={match} roster={roster} opponent={opponentOf(match)}
                      trigger={roster?.players?.length ? "Modifica roster" : "Conferma roster"}
                      variant={roster?.players?.length ? "secondary" : "primary"}/>
                    <span className="rnd-note">{deadlineLabel(match) ? `Entro ${deadlineLabel(match)}` : "Entro il giorno prima"}</span>
                  </> : <>
                    {status === "live" && <StatusBadge kind="live">Live</StatusBadge>}
                    {status === "final" && <StatusBadge kind="final">Finale</StatusBadge>}
                    {status === "scheduled" && <StatusBadge kind="date">
                      {match.scheduled_at ? (sameDay ? clock(match.scheduled_at) : shortDate(match.scheduled_at)) : "Da definire"}
                    </StatusBadge>}
                    <span className="rnd-note">
                      {status === "final" && boardsLabel(match.boards.length)}
                      {status === "live" && (match.boards.length ? `Board ${match.boards.length} live` : `Iniziata alle ${clock(match.scheduled_at)}`)}
                      {status === "scheduled" && (match.scheduled_at ? `Inizia alle ${clock(match.scheduled_at)}` : "Orario da definire")}
                    </span>
                    {match.rosters?.length > 0 && <RostersDialog match={match} byId={byId}/>}
                  </>}
                </div>
                <Link className="rnd-link" href={`/fights/${match.id}`} prefetch={false}>
                  <span className="sr-only">Apri {home?.name ?? "da definire"} contro {away?.name ?? "da definire"}</span>
                </Link>
              </article>;
            })}
          </div>
        </section>;
      })}
    </div>}
  </div>;
}
