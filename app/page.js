import Link from "next/link";
import { ChevronRight, Moon, Radio } from "lucide-react";
import { getTournament } from "@/lib/tournament";
import { getStandings, totalsForMatch } from "@/lib/standings";
import { guildShort } from "@/lib/guild";
import {
  clock, currentRound, featuredMatch, fightIndex, isToday, matchStatus, numberWord, ordinal, overviewTitle,
  recordLabel, restingTeams, roundMatches, roundPhase, roundStart, romeDay, shortDate, signed,
} from "@/lib/schedule";
import { Guild, GuildMark } from "@/app/ui/guild";
import { StatusBadge } from "@/app/ui/badge";
import { FightCard } from "@/app/ui/fight-card";
import "./home.css";

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);

// Kill totals from the battle boards, only for fights that have boards.
async function loadScores(matches, byId) {
  const entries = await Promise.all(matches.filter(match => match.boards.length).map(async match => {
    const { score } = await totalsForMatch(match.boards, byId.get(match.home_id), byId.get(match.away_id));
    return [match.id, score];
  }));
  return new Map(entries.filter(([, score]) => score));
}

function BigScore({ score }) {
  return <div className="home-score">
    <span className="sr-only">{score ? `Uccisioni: ${score.home} a ${score.away}` : "Uccisioni non ancora disponibili"}</span>
    {score ? <>
      <span className="home-score-value" aria-hidden="true">{score.home}</span>
      <span className="home-score-dash" aria-hidden="true">–</span>
      <span className="home-score-value" aria-hidden="true">{score.away}</span>
    </> : <span className="home-score-dash" aria-hidden="true">–</span>}
  </div>;
}

function Side({ team, record, align = "start" }) {
  return <div className={`home-side ${align === "end" ? "is-end" : ""}`}>
    <GuildMark team={team} size={64}/>
    <div className="home-side-text">
      <span className="home-side-name">{team?.name ?? "Da definire"}</span>
      <span className="home-side-record">{record}</span>
    </div>
  </div>;
}

function EarlierSide({ team, winnerId }) {
  const dim = Boolean(winnerId) && winnerId !== team?.id;
  return <span className="home-earlier-side">
    <GuildMark team={team} size={24}/>
    <span className={`home-earlier-name ${dim ? "is-dim" : ""}`}>{team ? guildShort(team.name) : "Da definire"}</span>
  </span>;
}

function featuredHead(match, status) {
  if (status === "live") {
    const boards = match.boards.length;
    return { badge: <StatusBadge kind="live">Live</StatusBadge>,
      note: `${boards ? `Board ${boards} in corso` : "In corso"}, iniziata alle ${clock(match.scheduled_at)}` };
  }
  if (status === "final") {
    const boards = match.boards.length;
    return { badge: <StatusBadge kind="final">Finale</StatusBadge>,
      note: boards ? `${boards} board, ${shortDate(match.scheduled_at) ?? "data da definire"}` : shortDate(match.scheduled_at) ?? "Risultato ufficiale" };
  }
  const today = isToday(match.scheduled_at);
  return { badge: <StatusBadge kind="date">{match.scheduled_at ? (today ? clock(match.scheduled_at) : shortDate(match.scheduled_at)) : "Da definire"}</StatusBadge>,
    note: match.scheduled_at ? `Inizia ${today ? "stasera" : shortDate(match.scheduled_at)} alle ${clock(match.scheduled_at)}` : "Data da definire" };
}

export default async function Home() {
  const { teams, matches, error } = await getTournament();
  const byId = new Map(teams.map(team => [team.id, team]));
  const now = Date.now();
  const featured = featuredMatch(matches, now);
  const [standings, scores] = await Promise.all([getStandings(teams, matches), loadScores(matches, byId)]);
  const records = new Map(standings.map(row => [row.team.id, recordLabel(row.wins, row.losses)]));
  const current = currentRound(matches);
  const rounds = [...new Set([1, 2, 3, 4, 5, ...matches.map(match => match.round)])].sort((a, b) => a - b);
  const lastRound = rounds.at(-1);

  const status = featured && matchStatus(featured, now);
  const head = featured && featuredHead(featured, status);
  const home = byId.get(featured?.home_id);
  const away = byId.get(featured?.away_id);
  const earlier = featured?.scheduled_at && roundMatches(matches, featured.round)
    .filter(match => match.id !== featured.id && match.scheduled_at && match.scheduled_at < featured.scheduled_at
      && romeDay(match.scheduled_at) === romeDay(featured.scheduled_at))
    .at(-1);

  return <div className="page home">
    <header className="page-head">
      <div className="page-head-text">
        <h1 className="page-title">{overviewTitle(matches, now)}</h1>
        <p className="page-subtitle">
          {teams.length > 1 ? `${capitalize(numberWord(teams.length))} gilde, tutte contro tutte una volta.` : "Ogni gilda affronta tutte le altre una volta."}
          {` Chi ha più punti dopo il turno ${lastRound} conquista la corona.`}
        </p>
      </div>
    </header>
    {error && <p className="toast is-error" role="alert">Dati del torneo momentaneamente non disponibili.</p>}

    <div className="home-main">
      <section className="panel home-live" aria-labelledby="home-live-title">
        <h2 className="sr-only" id="home-live-title">Partita in evidenza</h2>
        {featured ? <>
          <div className="home-live-head">
            {head.badge}
            <span className="home-live-note">{head.note}</span>
            <span className="home-spacer"/>
            <span className="home-live-round">Turno {featured.round}, {ordinal(fightIndex(matches, featured))} partita</span>
          </div>
          <div className="home-matchup">
            <Side team={home} record={records.get(home?.id) ?? ""}/>
            <BigScore score={scores.get(featured.id)}/>
            <Side team={away} record={records.get(away?.id) ?? ""} align="end"/>
          </div>
          <div className="home-live-foot">
            {earlier && <Link className="home-earlier" href={`/fights/${earlier.id}`} prefetch={false}>
              <span className="home-earlier-label">Partita precedente</span>
              <EarlierSide team={byId.get(earlier.home_id)} winnerId={earlier.winner_id}/>
              <span className="home-earlier-score">{scores.get(earlier.id) ? `${scores.get(earlier.id).home} – ${scores.get(earlier.id).away}` : "–"}</span>
              <EarlierSide team={byId.get(earlier.away_id)} winnerId={earlier.winner_id}/>
            </Link>}
            <span className="home-spacer"/>
            <Link className="btn btn-primary" href={`/fights/${featured.id}`} prefetch={false}>
              {status === "live" && <Radio size={18} strokeWidth={2} aria-hidden="true"/>}
              {status === "live" ? "Apri partita live" : "Apri partita"}
            </Link>
          </div>
        </> : <div className="home-live-empty">
          <h3 className="home-live-empty-title">Nessuna partita in programma</h3>
          <p className="page-subtitle">Le partite appariranno qui quando l’organizzatore pubblicherà il calendario.</p>
        </div>}
      </section>

      <section className="panel home-standings" aria-labelledby="home-standings-title">
        <div className="home-standings-head">
          <h2 className="section-title" id="home-standings-title">Classifica</h2>
          <span className="home-spacer"/>
          <span className="home-standings-note">3 punti per vittoria</span>
        </div>
        {standings.length ? <table className="home-table">
          <thead><tr>
            <th scope="col" className="home-col-rank">#</th>
            <th scope="col">Gilda</th>
            <th scope="col" className="home-col-num">Vinte–perse</th>
            <th scope="col" className="home-col-num">Diff. uccisioni</th>
            <th scope="col" className="home-col-points">Punti</th>
          </tr></thead>
          <tbody>{standings.map(row => <tr key={row.team.id}>
            <td className={`home-rank ${row.rank === 1 ? "is-first" : ""}`}>{row.rank}</td>
            <th scope="row"><Guild team={row.team}/></th>
            <td className="home-col-num">{row.wins}–{row.losses}</td>
            <td className="home-col-num">{signed(row.killDiff)}</td>
            <td className="home-points">{row.points}</td>
          </tr>)}</tbody>
        </table> : <p className="home-standings-empty">La classifica apparirà quando saranno iscritte le gilde.</p>}
      </section>
    </div>

    <section className="home-rounds" aria-labelledby="home-rounds-title">
      <div className="home-rounds-head">
        <h2 className="section-title" id="home-rounds-title">Turni</h2>
        <span className="home-spacer"/>
        <Link className="link-gold" href="/rounds">Calendario completo<ChevronRight size={18} strokeWidth={2} aria-hidden="true"/></Link>
      </div>
      <div className="home-round-cols">
        {rounds.map(round => {
          const fights = roundMatches(matches, round);
          const start = roundStart(matches, round);
          const tonight = fights.some(match => isToday(match.scheduled_at, now));
          const resting = restingTeams(teams, matches, round);
          return <div className={`home-round is-${roundPhase(round, current)}`} key={round}>
            <span className="home-track" aria-hidden="true"/>
            <h3 className="home-round-head">
              <span className="home-round-name">Turno {round}</span>
              <span className="home-round-date">{tonight ? "Stasera" : shortDate(start) ?? "Da definire"}</span>
            </h3>
            {fights.length ? fights.map(match => <FightCard key={match.id} href={`/fights/${match.id}`}
              home={byId.get(match.home_id)} away={byId.get(match.away_id)} score={scores.get(match.id) ?? null}
              winnerId={match.winner_id} live={matchStatus(match, now) === "live"}/>)
              : <p className="home-round-empty">Da programmare</p>}
            {resting.length > 0 && <p className="home-rest">
              <Moon size={16} strokeWidth={2} aria-hidden="true"/>
              <span>Riposa: {resting.map(team => team.name).join(", ")}</span>
            </p>}
          </div>;
        })}
      </div>
    </section>
  </div>;
}
