import Link from "next/link";
import { notFound } from "next/navigation";
import { getBattle } from "@/lib/albion";
import { boardScore, totalsForMatch } from "@/lib/standings";
import { getViewer, getTournament } from "@/lib/tournament";
import { addBoard, publishWinner, reportWinner } from "@/app/actions";
import { Notice } from "@/app/notice";
import "../../battles/albion.css";

const regions = [["eu","Europa"],["us","Americhe"],["asia","Asia"]];
const tabs = [["summary","Riepilogo"],["kills","Uccisioni"],["builds","Giocatori ed equipaggiamenti"]];
const number = n => Number.isFinite(n) ? n.toLocaleString("it-IT") : "—";
const date = value => value ? new Date(value).toLocaleString("it-IT", {
  dateStyle: "long", timeStyle: "short", timeZone: "Europe/Rome",
}) : "Data da definire";
const time = value => value ? new Date(value).toLocaleTimeString("it-IT", {
  hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Rome",
}) : "—";
const boardKey = board => `${board.region}:${board.id}`;
const itemImage = item => `https://render.albiononline.com/v1/item/${encodeURIComponent(item)}.png?size=64`;

function GuildScore({ team, kills, winner }) {
  return <div className="guild-score">
    <span className="guild-mark" style={{ "--guild": team.color }}>{team.name[0]}</span>
    <div><h2>{team.name}</h2><p>{winner ? "Vincitrice · +3 punti" : ""}</p></div>
    <strong>{number(kills)}</strong>
  </div>;
}

function FightManagement({ viewer, match, home, away }) {
  const captain = viewer?.role === "captain" && [home.id, away.id].includes(viewer.teamId);
  const organizer = viewer?.role === "organizer";
  if ((!captain && !organizer) || (captain && match.winner_id)) return null;
  return <section className="section">
    <h2>{organizer ? "Gestione partita" : "Segnala l’esito"}</h2>
    <div className="management-grid">
      {organizer && !match.winner_id && <form className="form-panel" action={addBoard}>
        <h2>Collega battle board</h2>
        <input type="hidden" name="match_id" value={match.id}/>
        <label>Regione<select name="region">{regions.map(([key,label]) => <option value={key} key={key}>{label}</option>)}</select></label>
        <label>ID battaglia<input name="board_id" required inputMode="numeric" pattern="[0-9]{1,15}"/></label>
        <button className="button">Collega board</button>
      </form>}
      <form className="form-panel" action={organizer ? publishWinner : reportWinner}>
        <h2>{organizer ? "Rendi ufficiale l’esito" : "La vincitrice secondo la tua squadra"}</h2>
        {match.report_conflict ? <p>Le squadre hanno inviato esiti discordanti.</p> :
          match.report_winner_id && !match.winner_id ? <p>È già stata inviata una segnalazione.</p> : null}
        <input type="hidden" name="match_id" value={match.id}/>
        <label>Squadra vincitrice<select name="winner_id" required defaultValue={match.winner_id ?? (match.report_conflict ? "" : match.report_winner_id ?? "")}>
          <option value="" disabled>Seleziona</option>
          <option value={home.id}>{home.name}</option><option value={away.id}>{away.name}</option>
        </select></label>
        <button className="button">{organizer ? "Pubblica esito" : "Invia segnalazione"}</button>
      </form>
    </div>
  </section>;
}

function Summary({ boards, home, away }) {
  const guilds = new Map();
  for (const board of boards) for (const guild of board.guildTotals) {
    if (!guild.name) continue;
    const row = guilds.get(guild.name) ?? { name: guild.name, kills: 0, deaths: 0, fame: 0 };
    for (const key of ["kills","deaths","fame"]) row[key] += guild[key] ?? 0;
    guilds.set(row.name, row);
  }
  return <>
    {home && boards.length > 0 && <section className="section">
      <h2>Uccisioni per battle board</h2>
      <div className="board-chart">{boards.map(board => {
        const score = boardScore(board, home, away);
        const max = Math.max(score?.home ?? 0, score?.away ?? 0, 1);
        return <article className="form-panel" key={boardKey(board)}>
          <h3>Board #{board.id} · {time(board.start)}–{time(board.end)}</h3>
          {score ? [[home,score.home],[away,score.away]].map(([team,kills]) =>
            <div className="board-bar" key={team.id}>
              <span>{team.name}</span><meter min={0} max={max} value={kills} aria-label={`${team.name}: uccisioni`}/><strong>{kills}</strong>
            </div>) : <p>I nomi delle gilde non corrispondono ai dati Albion di questa board.</p>}
        </article>;
      })}</div>
    </section>}
    {guilds.size > 0 && <section className="section"><h2>Statistiche delle gilde</h2>
      <div className="table-wrap"><table><thead><tr><th>Gilda</th><th>Uccisioni</th><th>Morti</th><th>Fama</th></tr></thead><tbody>
        {[...guilds.values()].sort((a,b) => b.kills-a.kills).map(guild => <tr key={guild.name}>
          <td>{guild.name}</td><td>{number(guild.kills)}</td><td>{number(guild.deaths)}</td><td>{number(guild.fame)}</td>
        </tr>)}
      </tbody></table></div>
      <p className="muted">Danno e guarigione totali non sono disponibili in modo affidabile dalle board Albion.</p>
    </section>}
  </>;
}

function Kills({ boards }) {
  const events = boards.flatMap(board => board.kills.map(kill => ({ ...kill, region: board.region })))
    .sort((a,b) => Date.parse(a.time)-Date.parse(b.time));
  return <section className="section">
    <h2>Registro uccisioni</h2>
    {boards.some(board => !board.eventsComplete) && <p className="notice">Feed parziale: {events.length} eventi recuperati sulle board disponibili.</p>}
    {events.length ? <div className="table-wrap"><table><thead><tr><th>Ora (Italia)</th><th>Uccisore</th><th>Vittima</th><th>Fama</th><th>IP vittima</th></tr></thead><tbody>
      {events.map(kill => <tr key={`${kill.region}:${kill.id}`}><td>{time(kill.time)}</td>
        <td>{kill.killer || "—"}<br/><small className="muted">{[kill.killerGuild,kill.killerWeapon].filter(Boolean).join(" · ")}</small></td>
        <td>{kill.victim || "—"}<br/><small className="muted">{[kill.victimGuild,kill.victimWeapon].filter(Boolean).join(" · ")}</small></td>
        <td>{number(kill.fame)}</td><td>{Number.isFinite(kill.ip) ? number(Math.round(kill.ip)) : "—"}</td></tr>)}
    </tbody></table></div> : <p className="empty compact">Nessun evento disponibile per le board selezionate.</p>}
  </section>;
}

function Builds({ boards }) {
  const players = new Map();
  for (const board of boards) for (const player of board.players) {
    const key = `${board.region}:${player.name}`;
    const row = players.get(key) ?? { ...player, kills: 0, deaths: 0 };
    row.kills += player.kills ?? 0;
    row.deaths += player.deaths ?? 0;
    if (player.build?.length) row.build = player.build;
    players.set(key,row);
  }
  return <section className="section">
    <h2>Giocatori ed equipaggiamenti</h2>
    <p className="muted">Ultimo equipaggiamento osservato negli eventi disponibili.</p>
    <div className="build-grid">{[...players].sort((a,b) => b[1].kills-a[1].kills).map(([id,player]) => <article className="build-card" key={id}>
      <div className="build-player"><b>{player.name}</b><span>{player.guild || "Senza gilda"}</span></div>
      {player.build?.length ? <div className="build-items">{player.build.map((item,index) =>
        <img key={`${item}:${index}`} src={itemImage(item)} alt={item} title={item} loading="lazy" width="48" height="48"/>
      )}</div> : <p className="muted">Equipaggiamento non rilevato</p>}
      <small>{number(player.kills)} uccisioni · {number(player.deaths)} morti</small>
    </article>)}</div>
  </section>;
}

export default async function FightDetail({ params, searchParams }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const tab = tabs.some(([key]) => key === query.tab) ? query.tab : "summary";
  const external = /^\d{1,15}$/.test(id);
  const region = regions.some(([key]) => key === query.region) ? query.region : "eu";
  if (!external && !/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [viewer, tournament] = external ? [null, null] : await Promise.all([getViewer(), getTournament()]);
  const match = tournament?.matches.find(match => match.id === id);
  if (!external && !match) {
    if (tournament.error) return <div className="page"><p className="notice" role="alert">Dati del torneo non disponibili. Riprova tra poco.</p></div>;
    notFound();
  }
  const home = tournament?.teams.find(team => team.id === match.home_id);
  const away = tournament?.teams.find(team => team.id === match.away_id);
  const boards = external ? [{ region, id }] : match.boards;
  const selected = boards.find(board => boardKey(board) === query.board);
  const selectedBoards = selected ? [selected] : boards;
  const { summaries, score } = await totalsForMatch(selectedBoards, home, away);
  const details = tab === "summary" ? summaries : (await Promise.allSettled(summaries.map(board =>
    getBattle(board.region, board.id)
  ))).flatMap(result => result.status === "fulfilled" ? [result.value] : []);
  const href = (next, board = selected) => `/fights/${id}?${new URLSearchParams({
    tab: next, ...(external ? { region } : board ? { board: boardKey(board) } : {}),
  })}`;
  const back = external ? `/battles?region=${region}` : "/rounds";

  return <div className="page albion-page">
    <Link className="back-link" href={back}>← {external ? "Tutte le battaglie" : "Calendario"}</Link>
    <Notice query={query}/>
    <header className="fight-heading"><div>
      <p className="kicker">{external ? `ALBION ONLINE · ${region.toUpperCase()}` : `TURNO ${match.round} · ${match.winner_id ? "FINALE" : "ESITO NON PUBBLICATO"}`}</p>
      <h1 className="page-title">{external ? `Scontro #${id}` : `${home.name} — ${away.name}`}</h1>
      <p className="fight-date">{date(external ? summaries[0]?.start : match.scheduled_at)}</p>
    </div>{external && summaries.length > 0 && <div className="fight-total"><b>{number(summaries[0].totalKills)}</b><span>uccisioni</span></div>}</header>
    {match && <section className="fight-score" aria-label="Punteggio">
      <GuildScore team={home} kills={score?.home} winner={match.winner_id === home.id}/>
      <GuildScore team={away} kills={score?.away} winner={match.winner_id === away.id}/>
    </section>}
    {!external && boards.length > 0 && <nav className="region-tabs" aria-label="Battle board">
      <Link aria-current={!selected ? "page" : undefined} prefetch={false} href={href(tab,null)}>Tutte le board</Link>
      {boards.map((board,index) => <Link key={boardKey(board)} aria-current={selected === board ? "page" : undefined} prefetch={false} href={href(tab,board)}>Board {index+1}</Link>)}
    </nav>}
    <nav className="fight-tabs" aria-label="Sezioni partita">{tabs.map(([key,label]) =>
      <Link key={key} prefetch={false} href={href(key)} aria-current={tab === key ? "page" : undefined}>{label}</Link>
    )}</nav>
    {!boards.length && <p className="empty compact">Nessuna battle board collegata.</p>}
    {details.length < selectedBoards.length && <p className="notice" role="status">Una o più battle board non sono disponibili. Controlla l’ID o riprova fra poco.</p>}
    {tab === "summary" && <Summary boards={summaries} home={home} away={away}/>}
    {tab === "kills" && details.length > 0 && <Kills boards={details}/>}
    {tab === "builds" && details.length > 0 && <Builds boards={details}/>}
    {match && <FightManagement viewer={viewer} match={match} home={home} away={away}/>}
  </div>;
}
