"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["/", "Panoramica"], ["/rounds", "Partite"], ["/guilds", "Gilde"],
  ["/stats", "Statistiche"], ["/rules", "Regolamento"], ["/battles", "Battaglie"], ["/weapons", "Armi"],
];

export default function SiteNav() {
  const path = usePathname();
  return <nav aria-label="Navigazione principale">{links.map(([href,label]) =>
    <Link key={href} href={href} prefetch={false} aria-current={path === href ? "page" : undefined}>{label}</Link>
  )}</nav>;
}
