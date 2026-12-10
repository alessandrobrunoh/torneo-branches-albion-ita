import Link from "next/link";
import { LogOut } from "lucide-react";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "../design/tokens.css";
import "./globals.css";
import { getViewer } from "../lib/tournament.js";
import { logout } from "./actions.js";
import SiteNav from "./site-nav.js";

export const metadata = {
  title: "Italian Tournament — Albion Online",
  description: "Torneo competitivo Albion Online",
};

const ROLES = { organizer: "Organizzatore", captain: "Capitano" };

export default async function RootLayout({ children }) {
  const viewer = await getViewer();
  const name = viewer?.email?.split("@")[0] ?? "";
  return <html lang="it"><body>
    <a className="skip-link btn btn-secondary" href="#content">Vai al contenuto</a>
    <header className="site-header">
      <Link className="brand" href="/">
        <img className="brand-flag" src="/icon.svg" width="30" height="20" alt=""/>
        <span className="brand-name">ITALIAN TOURNAMENT</span>
      </Link>
      <SiteNav/>
      <span className="header-spacer"/>
      <div className="account">
        {viewer ? <>
          <Link className="user" href={viewer.role === "organizer" ? "/organizer" : "/rounds"}>
            <span className="user-mark" aria-hidden="true">{name[0]?.toUpperCase() ?? "?"}</span>
            <span className="user-text"><span className="user-name">{name}</span><span className="user-role">{ROLES[viewer.role]}</span></span>
          </Link>
          <form action={logout}><button className="btn btn-ghost btn-sm" aria-label="Esci"><LogOut size={18} aria-hidden="true"/></button></form>
        </> : <Link className="btn btn-secondary btn-sm" href="/login">Accedi</Link>}
      </div>
    </header>
    <main id="content">{children}</main>
  </body></html>;
}
