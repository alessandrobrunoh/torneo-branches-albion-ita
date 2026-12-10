import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Hash, Search } from "lucide-react";
import { getBattles } from "@/lib/albion";
import { Field } from "@/app/ui/field";
import { Select } from "@/app/ui/select";
import "./battles.css";

export const metadata = { title: "Battaglie — Italian Tournament" };

const REGIONS = [{ value: "eu", label: "Europa" }, { value: "us", label: "Americhe" }, { value: "asia", label: "Asia" }];
const day = new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Rome" });
const hour = new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
const number = value => value.toLocaleString("it-IT");

function duration(start, end) {
  const minutes = Math.round((new Date(end) - new Date(start)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return null;
  if (minutes < 1) return "meno di 1 min";
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}

export default async function Battles({ searchParams }) {
  const params = await searchParams;
  const region = REGIONS.some(option => option.value === params?.region) ? params.region : "eu";
  const id = typeof params?.id === "string" ? params.id.trim() : "";
  if (/^\d{1,15}$/.test(id)) redirect(`/fights/${id}?region=${region}`);
  const regionLabel = REGIONS.find(option => option.value === region).label;
  let battles = [];
  let failed = false;
  try { battles = await getBattles(region, { limit: 30 }); } catch { failed = true; }

  return <div className="page battles-page">
    <div className="page-head">
      <div className="page-head-text">
        <h1 className="page-title">Battaglie recenti</h1>
        <p className="page-subtitle">I grandi scontri di Albion Online, dai dati ufficiali di gioco.</p>
      </div>
      <form className="battles-search" action="/battles" role="search">
        <Select name="region" label="Regione" options={REGIONS} defaultValue={region} submitOnChange className="battles-region"/>
        <Field label="ID della battle board" icon={Hash} name="id" defaultValue={id} inputMode="numeric" autoComplete="off" pattern="[0-9]{1,15}"
          placeholder="Es. 184227341" className="battles-id" error={id ? "Usa solo cifre, fino a 15." : undefined}/>
        <button className="btn btn-primary"><Search size={18} strokeWidth={2} aria-hidden="true"/>Cerca</button>
      </form>
    </div>

    {failed ? <div className="empty-state" role="alert">
      <h2>Dati non disponibili</h2><p>Non è stato possibile recuperare le battaglie. Riprova tra poco.</p>
    </div> : !battles.length ? <div className="empty-state">
      <h2>Nessuna battaglia trovata</h2><p>Non ci sono scontri recenti da mostrare per questa regione.</p>
    </div> : <section className="panel battles-panel" aria-labelledby="battles-title">
      <div className="battles-head">
        <h2 className="section-title" id="battles-title">Ultime {battles.length} battaglie</h2>
        <span className="battles-note">{regionLabel} · aggiornate ogni minuto</span>
      </div>
      <table className="battles-table">
        <thead><tr>
          <th scope="col">Battaglia</th>
          <th scope="col">Inizio</th>
          <th scope="col" className="battles-col-time">Durata</th>
          <th scope="col" className="battles-col-num">Uccisioni</th>
          <th scope="col" className="battles-col-go"><span className="sr-only">Apri</span></th>
        </tr></thead>
        <tbody>{battles.map(battle => <tr key={battle.id}>
          <td><Link className="battles-link" href={`/fights/${battle.id}?region=${region}`} prefetch={false}>#{battle.id}</Link></td>
          <td>{battle.start ? <>{day.format(new Date(battle.start))} <span className="muted">{hour.format(new Date(battle.start))}</span></> : <span className="muted">—</span>}</td>
          <td className="battles-col-time">{duration(battle.start, battle.end) ?? <span className="muted">—</span>}</td>
          <td className="battles-col-num"><span className="battles-kills">{number(battle.totalKills)}</span></td>
          <td className="battles-col-go"><ChevronRight size={18} strokeWidth={2} aria-hidden="true"/></td>
        </tr>)}</tbody>
      </table>
    </section>}
  </div>;
}
