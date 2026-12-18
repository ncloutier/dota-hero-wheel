// Static application data and unbiased random selection.
export const RANDOM_POOL_SIZES = ["48", "24", "12"];
const CDN = "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes";
const ATTRIBUTES = ["Strength", "Agility", "Intelligence", "Universal"];

export function prepareRoster(raw) {
  if (!Array.isArray(raw) || !raw.length) throw new Error("Empty hero roster.");
  const seen = new Set();
  return raw.map(hero => {
    if (!/^[a-z0-9_]+$/.test(hero.slug) || seen.has(hero.slug)) {
      throw new Error("Invalid or duplicate hero slug.");
    }
    seen.add(hero.slug);
    return {
      ...hero,
      icon: `${CDN}/icons/${hero.slug}.png`,
      portrait: `${CDN}/${hero.slug}.png`,
      attribute_name: ATTRIBUTES[hero.attribute] || "Unknown",
    };
  });
}

export function validatePools(pools, roster) {
  const slugs = new Set(roster.map(hero => hero.slug));
  const reserved = new Set(["all", ...RANDOM_POOL_SIZES]);
  for (const [key, config] of Object.entries(pools)) {
    if (
      reserved.has(key) ||
      typeof config.title !== "string" ||
      !Array.isArray(config.heroes) ||
      !config.heroes.length ||
      new Set(config.heroes).size !== config.heroes.length ||
      config.heroes.some(slug => !slugs.has(slug))
    ) throw new Error(`Invalid themed hero pool: ${key}`);
  }
  return pools;
}

export function randomIndex(count, random = globalThis.crypto) {
  if (!Number.isInteger(count) || count < 1 || count > 0x100000000) {
    throw new RangeError("Invalid pool size.");
  }
  // Reject the incomplete modulo interval, so all choices have equal odds.
  const limit = Math.floor(0x100000000 / count) * count;
  const value = new Uint32Array(1);
  do {
    random.getRandomValues(value);
  } while (value[0] >= limit);
  return value[0] % count;
}

export function makePool(key, roster, pools) {
  if (key === "all") return [...roster];
  if (Object.hasOwn(pools, key)) {
    const bySlug = new Map(roster.map(hero => [hero.slug, hero]));
    return pools[key].heroes.map(slug => bySlug.get(slug));
  }
  if (!RANDOM_POOL_SIZES.includes(key)) throw new Error("Unknown pool.");
  const result = [...roster];
  const count = Math.min(Number(key), result.length);
  // Partial Fisher–Yates shuffle: sample without replacement.
  for (let i = 0; i < count; i++) {
    const j = i + randomIndex(result.length - i);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result.slice(0, count);
}
