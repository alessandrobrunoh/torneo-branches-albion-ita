import Link from "next/link";
import { getTournament } from "@/lib/tournament";
import "../league.css";

export default async function Rules() {
  const { teams, matches } = await getTournament();
  const pairs = new Map(matches.map(match => [[match.home_id,match.away_id].sort().join(":"),match]));
  const rules = [
    ["01", "Formato", "Cinque gilde, cinque turni e dieci partite. Ogni gilda affronta tutte le altre una volta e riposa in un turno."],
    ["02", "Come si vince", "Vince la gilda con più uccisioni sulle board collegate. In caso di parità decide la fama da uccisioni. I capitani segnalano l’esito e l’organizzazione lo pubblica."],
    ["03", "Classifica", "Una vittoria vale tre punti. A parità contano la differenza uccisioni e, fra due gilde, lo scontro diretto. Se mancano dati, la classifica non forza lo spareggio."],
    ["04", "Battle board", "Una partita può produrre più board. L’organizzazione le collega alla partita e i totali vengono sommati."],
    ["05", "Roster", "Il capitano conferma da 10 a 20 personaggi per partita entro le 23:59 del giorno precedente (ora italiana). Un personaggio può giocare per una sola gilda."],
    ["06", "MVP", "Il design prevede MVP per danno e cure. La fonte Albion non fornisce totali affidabili per queste due metriche, quindi il sito non assegna automaticamente gli MVP."],
  ];
  return <div className="page"><p className="kicker">PRIMA DI SCENDERE IN CAMPO</p><h1 className="page-title">Regolamento</h1>
    <p className="lede">Le regole che definiscono la competizione. Gioca con correttezza, rispetta ogni avversario.</p>
    <div className="rules-grid">
      <div className="rule-list">{rules.map(([number, title, description]) => <article className="rule" key={number}><b>{number}</b><div><h2>{title}</h2><p>{description}</p></div></article>)}</div>
      <section className="league-panel">
        <div className="panel-title"><h2>Chi incontra chi</h2></div>
        {teams.length ? <div className="table-wrap"><table aria-label="Turni per coppia di gilde">
          <thead><tr><th scope="col">Gilda</th>{teams.map(team => <th scope="col" key={team.id} title={team.name}>{team.name.slice(0,3)}</th>)}</tr></thead>
          <tbody>{teams.map(team => <tr key={team.id}><th scope="row">{team.name}</th>{teams.map(other => {
            const match = pairs.get([team.id,other.id].sort().join(":"));
            return <td key={other.id}>{match ? <Link href={`/fights/${match.id}`} prefetch={false}>T{match.round}</Link> : "—"}</td>;
          })}</tr>)}</tbody>
        </table></div> : <p className="muted">Gli accoppiamenti appariranno con il calendario.</p>}
      </section>
    </div>
  </div>;
}
