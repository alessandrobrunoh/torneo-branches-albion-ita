import Link from "next/link";
import { redirect } from "next/navigation";
import { getBattles } from "@/lib/albion";
import "./albion.css";

const date = (value) => value ? new Date(value).toLocaleString("it-IT", { dateStyle: "medium", timeStyle: "short" }) : "Data non disponibile";

export default async function Battles({ searchParams }) {
  const params = await searchParams;
  const region = ["eu", "us", "asia"].includes(params?.region) ? params.region : "eu";
  if (typeof params.id === "string" && /^\d{1,15}$/.test(params.id)) redirect(`/fights/${params.id}?region=${region}`);
  let battles = [];
  let failed = false;
  try { battles = await getBattles(region, { limit: 30 }); } catch { failed = true; }
  return <div className="page albion-page">
    <p className="kicker">ALBION ONLINE · {region.toUpperCase()}</p>
    <h1 className="page-title">Battaglie recenti</h1>
    <p className="lede">I grandi scontri di Albion, aggiornati dai dati ufficiali di gioco.</p>
    <div className="actions">
      <nav className="region-tabs" aria-label="Seleziona regione">{[["eu","Europa"],["us","Americhe"],["asia","Asia"]].map(([key,label])=><Link prefetch={false} aria-current={key===region?"page":undefined} href={`/battles?region=${key}`} key={key}>{label}</Link>)}</nav>
      <form className="actions" action="/battles"><input type="hidden" name="region" value={region}/><label className="field">Cerca per ID<input name="id" inputMode="numeric" pattern="[0-9]{1,15}" required/></label><button className="button secondary">Cerca</button></form>
    </div>
    {failed ? <div className="empty"><span>!</span><h3>Dati non disponibili</h3><p>Non è stato possibile recuperare le battaglie. Riprova tra poco.</p></div> :
      battles.length ? <div className="battle-list">{battles.map((battle)=><Link className="battle-card" prefetch={false} href={`/fights/${battle.id}?region=${region}`} key={battle.id}>
        <div><span className="kicker">BATTAGLIA #{battle.id}</span><h2>{date(battle.start)}</h2></div>
        <div className="battle-kills"><b>{battle.totalKills.toLocaleString("it-IT")}</b><span>uccisioni</span></div><span className="battle-arrow" aria-hidden="true">→</span>
      </Link>)}</div> : <div className="empty"><span>✦</span><h3>Nessuna battaglia trovata</h3><p>Non ci sono scontri recenti da mostrare per questa regione.</p></div>}
  </div>;
}
