import { guildLetter, guildShort } from "@/lib/guild";

// Size -> [radius, letter size], taken from every mark in the Pencil design.
const SIZES = {
  16: [3, 9], 18: [4, 10], 20: [4, 11], 24: [5, 13], 28: [6, 16], 32: [6, 18],
  36: [7, 20], 40: [8, 22], 56: [11, 31], 64: [13, 36],
};

export function GuildMark({ team, size = 28, className = "" }) {
  const [radius, font] = SIZES[size] ?? SIZES[28];
  return <span className={`guild-mark ${className}`} aria-hidden="true" style={{
    "--mark": team?.color ?? "var(--surface-3)", "--mark-size": `${size}px`,
    "--mark-radius": `${radius}px`, "--mark-font": `${font}px`,
  }}>{team ? guildLetter(team.name) : "?"}</span>;
}

// Mark + name. `short` shows "Wolves" instead of "Martlock Wolves"; `dim` is the losing side.
export function Guild({ team, size = 28, short = false, dim = false, className = "" }) {
  const name = team ? (short ? guildShort(team.name) : team.name) : "Da definire";
  return <span className={`guild ${dim ? "is-dim" : ""} ${className}`}>
    <GuildMark team={team} size={size}/><span className="guild-name">{name}</span>
  </span>;
}
