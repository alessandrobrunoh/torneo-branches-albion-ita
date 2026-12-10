import Link from "next/link";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "../design/tokens.css";
import "./globals.css";
import "./forms.css";
import { getViewer } from "../lib/tournament.js";
import { logout } from "./actions.js";
import SiteNav from "./site-nav.js";

export const metadata = {
  title: "Italian Tournament — Albion Online",
  description: "Torneo competitivo Albion Online",
};

export default async function RootLayout({ children }) {
  const viewer = await getViewer();
  return <html lang="it"><body>
    <a className="skip-link" href="#content">Vai al contenuto</a>
    <header className="topbar"><Link className="brand" href="/"><img src="/icon.svg" width="30" height="20" alt=""/>Italian Tournament</Link>
      <SiteNav/>
      {viewer ? <div className="account-nav">
        <Link href={viewer.role === "organizer" ? "/organizer" : "/rounds"}>{viewer.role === "organizer" ? "Organizzazione" : "Area capitano"}</Link>
        <form action={logout}><button className="button small secondary">Esci</button></form>
      </div> : <Link className="button small secondary" href="/login">Accedi <span aria-hidden="true">↗</span></Link>}
    </header>
    <main id="content">{children}</main>
    <footer><span>Italian Tournament</span><span>Torneo della community di Albion Online</span></footer>
  </body></html>;
}
