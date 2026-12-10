import Link from "next/link";
import { getTournament } from "@/lib/tournament";
import { getWeapons } from "@/lib/albion";
import { boardScore, getStandings, totalsForMatch } from "@/lib/standings";
import { guildShort } from "@/lib/guild";
import { guildProfiles, isLive, loadFinishedBoards, ordinal, weaponNamer } from "@/lib/season";
import { GuildMark } from "@/app/ui/guild";
import { ItemSlot } from "@/app/ui/item-slot";
import "./guilds.css";

export const metadata = { title: "Gilde — Italian Tournament" };

const COUNTS = ["Nessuna gilda", "Una gilda", "Due gilde", "Tre gilde", "Quattro gilde", "Cinque gilde"];
const signed = value => value === null || value === undefined ? "—" : value > 0 ? `+${value}` : String(value);

// Kills of every board of a fight, only when all of them are readable and both guilds are on each board.
function fightScore(battles, failed, home, away) {
  if (!battles.length || failed || !home || !away) return null;
  const scores = battles.map(battle => boardScore(battle, home, away));
  return scores.every(Boolean) ? scores.reduce((sum, score) => ({ home: sum.home + score.home, away: sum.away + score.away }), { home: 0, away: 0 }) : null;
}

function rosterSize(team, matches) {
  const sizes = matches.flatMap(match => match.rosters ?? [])
    .filter(roster => roster.team_id === team.id && roster.confirmed_at && roster.players?.length)
    .map(roster => roster.players.length);
  return sizes.length ? Math.round(sizes.reduce((sum, size) => sum + size, 0) / sizes.length) : null;
}

function Results({ team, matches, byId, scores }) {
  const own = matches.filter(match => match.home_id === team.id || match.away_id === team.id)
    .sort((a, b) => a.round - b.round || String(a.scheduled_at).localeCompare(String(b.scheduled_at)));
  const next = own.find(match => !match.winner_id && !isLive(match));
  return <ol className="gd-results">{own.map(match => {
    const opponent = byId.get(match.home_id === team.id ? match.away_id : match.home_id);
    const score = scores.get(match.id);
    const ownScore = score && (match.home_id === team.id ? `${score.home}–${score.away}` : `${score.away}–${score.home}`);
    const [state, tag] = match.winner_id
      ? (match.winner_id === team.id ? ["win", "V"] : ["loss", "S"])
      : isLive(match) ? ["live", "Live"] : ["next", match === next ? "Pross." : "—"];
    return <li key={match.id}>
      <Link className={`gd-result is-${state}`} href={`/fights/${match.id}`} prefetch={false}
        aria-label={`Turno ${match.round}: contro ${opponent?.name ?? "da definire"}`}>
        <span className="gd-tag">{tag}</span>
        <GuildMark team={opponent} size={20}/>
        <span className="gd-opponent">{opponent ? guildShort(opponent.name) : "Da definire"}</span>
        <span className="gd-score">{state === "next" ? `T${match.round}` : ownScore ?? "–"}</span>
      </Link>
    </li>;
  })}</ol>;
}

export default async function Guilds() {
  const [{ teams = [], matches = [], error }, catalog] = await Promise.all([getTournament(), getWeapons()]);
  const byId = new Map(teams.map(team => [team.id, team]));
  const liveWithBoards = matches.filter(match => isLive(match) && match.boards?.length);
  const [standings, fights, live] = await Promise.all([
    getStandings(teams, matches),
    loadFinishedBoards(matches),
    Promise.all(liveWithBoards.map(async match =>
      [match.id, (await totalsForMatch(match.boards, byId.get(match.home_id), byId.get(match.away_id))).score])),
  ]);
  const scores = new Map([
    ...fights.map(({ match, battles, failed }) => [match.id, fightScore(battles, failed, byId.get(match.home_id), byId.get(match.away_id))]),
    ...live,
  ]);
  const profiles = guildProfiles(teams, fights);
  const weaponName = weaponNamer(catalog);
  const count = teams.length;

  return <div className="page gd-page">
    <div className="page-head">
      <div className="page-head-text">
        <h1 className="page-title">Gilde</h1>
        <p className="page-subtitle">{error ? "Impossibile caricare i dati del torneo." : count
          ? `${COUNTS[count] ?? `${count} gilde`}, ${count === 1 ? "in classifica" : "ordinate secondo la classifica attuale"}.`
          : "Le gilde iscritte al torneo compariranno qui."}</p>
      </div>
    </div>

    {count ? <div className="gd-grid">{standings.map(({ team, wins, losses, points, rank, killDiff }) => {
      const profile = profiles.get(team.id);
      const roster = rosterSize(team, matches);
      const size = profile?.playersPerFight
        ? `Circa ${profile.playersPerFight} giocatori per partita`
        : roster ? `Roster di circa ${roster} giocatori` : "Giocatori per partita: —";
      const weapons = [...(profile?.weapons ?? []), null, null, null, null].slice(0, 4);
      return <article className="panel gd-card" key={team.id} style={{ "--team": team.color ?? "var(--surface-3)" }} aria-labelledby={`gd-${team.id}`}>
        <div className="gd-top">
          <div className="gd-top-row">
            <GuildMark team={team} size={56}/>
            <span className={`gd-rank${rank === 1 ? " is-first" : ""}`} aria-label={`${rank}° in classifica`}>{ordinal(rank)}</span>
          </div>
          <div className="gd-name-block">
            <h2 className="gd-name" id={`gd-${team.id}`}>{team.name}</h2>
            <p className="gd-captain">{team.captain ? `Capitano ${team.captain}` : "Capitano da definire"}</p>
          </div>
        </div>
        <dl className="gd-stats">
          <div><dt>Punti</dt><dd>{points}</dd></div>
          <div><dt>Vinte–perse</dt><dd>{wins}–{losses}</dd></div>
          <div><dt>Diff. uccisioni</dt><dd>{signed(killDiff)}</dd></div>
        </dl>
        <section className="gd-weapons" aria-label="Armi più usate">
          <h3 className="gd-label">Armi più usate</h3>
          <div className="gd-weapon-row">{weapons.map((type, index) =>
            <ItemSlot key={type ?? `empty-${index}`} type={type} size={48} label={type ? weaponName(type) ?? type : undefined}/>)}</div>
          <p className="gd-label">{size}</p>
        </section>
        <section className="gd-fights" aria-label="Partite">
          <h3 className="gd-label">Partite</h3>
          <Results team={team} matches={matches} byId={byId} scores={scores}/>
        </section>
      </article>;
    })}</div> : <div className="empty-state"><h2>Nessuna gilda iscritta</h2><p>Le squadre partecipanti verranno mostrate qui.</p></div>}
  </div>;
}
