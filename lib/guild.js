// "Martlock Wolves" -> short "Wolves", letter "W". Matches the guild marks in the design.
const words = name => String(name ?? "").trim().split(/\s+/).filter(Boolean);

export const guildShort = name => words(name).at(-1) ?? "—";
export const guildLetter = name => (words(name).at(-1)?.[0] ?? "?").toUpperCase();
