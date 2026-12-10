export function extractWeapons(rows) {
  if (!Array.isArray(rows)) throw new Error("Invalid Albion item dataset");
  return rows.flatMap(item => {
    const match = /^(T[1-8])_((MAIN|2H|OFF)_[A-Z0-9_]+?)(?:@([1-4]))?$/.exec(item?.UniqueName);
    if (!match || match[2].startsWith("2H_TOOL_")) return [];
    return [{
      id: item.UniqueName,
      name: item.LocalizedNames?.["IT-IT"] ?? item.LocalizedNames?.["EN-US"] ?? item.UniqueName,
      family: match[2], slot: match[3], tier: Number(match[1][1]),
      enchantment: Number(match[4] ?? 0),
    }];
  });
}
