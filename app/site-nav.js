"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["/", "Panoramica"], ["/rounds", "Turni"], ["/guilds", "Gilde"], ["/stats", "Statistiche"],
  ["/rules", "Regolamento"], ["/battles", "Battaglie"], ["/weapons", "Armi"],
];

// A fight belongs to the rounds section, as in the design.
const section = path => path.startsWith("/fights/") ? "/rounds" : path;

export default function SiteNav() {
  const current = section(usePathname());
  return <nav className="site-nav" aria-label="Navigazione principale">{links.map(([href, label]) =>
    <Link key={href} href={href} prefetch={false} aria-current={current === href ? "page" : undefined}>{label}</Link>
  )}</nav>;
}
