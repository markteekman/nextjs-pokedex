import Fuse from "fuse.js/basic";
import type { PokemonSearchItem } from "./pokemon-types";

// Keep official spelling in results, but accept "mr mime", "farfetchd" and "nidoran f".
function nameKey(value: string) {
  return value
    .toLowerCase()
    .replace(/[\s.'’-]/g, "")
    .replace(/^nidoranf$/, "nidoran♀")
    .replace(/^nidoranm$/, "nidoran♂");
}

export function createPokemonSearch(pokemons: PokemonSearchItem[]) {
  const catalog = pokemons.map((pokemon) => ({
    pokemon,
    key: nameKey(pokemon.name),
  }));
  const fuzzy = new Fuse(catalog, {
    keys: ["key"],
    threshold: 0.3,
    ignoreLocation: true,
  });

  return (value: string) => {
    const query = value.trim();
    if (/^#?\d+$/.test(query)) {
      const id = Number(query.replace("#", ""));
      return {
        items: pokemons.filter((pokemon) => pokemon.id === id),
        suggested: false,
      };
    }

    const key = nameKey(query);
    if (!/^[a-z♀♂][a-z0-9♀♂]*$/.test(key)) {
      return { items: [], suggested: false };
    }

    // Keep National Pokédex order within each group.
    const exact: PokemonSearchItem[] = [];
    const prefixes: PokemonSearchItem[] = [];
    const partials: PokemonSearchItem[] = [];
    for (const { pokemon, key: name } of catalog) {
      if (name === key) exact.push(pokemon);
      else if (name.startsWith(key)) prefixes.push(pokemon);
      else if (name.includes(key)) partials.push(pokemon);
    }
    const items = [...exact, ...prefixes, ...partials];
    if (items.length || key.length < 4 || key.length > 32) {
      return { items, suggested: false };
    }

    const suggestions = fuzzy.search(key).map(({ item }) => item.pokemon);
    return { items: suggestions, suggested: suggestions.length > 0 };
  };
}

/** Map a normalized match back to the original spelling, including punctuation. */
export function getMatchRange(text: string, query: string) {
  if (text.startsWith("#")) {
    const digits = query.trim().replace(/^#/, "");
    if (!/^\d+$/.test(digits)) return null;
    if (Number(digits) !== Number(text.slice(1))) return null;
    return {
      start: Math.max(1, text.length - digits.length),
      end: text.length,
    };
  }

  const key = nameKey(query);
  const start = nameKey(text).indexOf(key);
  if (!key || start < 0) return null;
  if (/^[a-z0-9]+$/i.test(text)) return { start, end: start + key.length };
  const offsets = Array.from(text.matchAll(/[a-z0-9♀♂]/gi), (m) => m.index);
  const first = offsets[start];
  const last = offsets[start + key.length - 1];
  return first == null || last == null ? null : { start: first, end: last + 1 };
}
