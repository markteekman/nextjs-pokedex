import type { PokemonListPage, PokemonSearchItem } from "./pokemon-types";

export type OverviewSnapshot = {
  filterKey: string;
  page: PokemonListPage;
  returnTo: { id: number; scrollTop: number } | null;
};

export type SearchPosition = {
  query: string;
  id: number;
  scrollTop: number;
  items: PokemonSearchItem[];
  suggested: boolean;
};

export type DetailStep = {
  origin: string;
  href: string;
  direction: "previous" | "next";
};

export type DetailNavigation = {
  origin: string;
  direction?: DetailStep["direction"];
  source: "search" | "overview" | "direct";
  href: string;
  label: string;
  ids?: number[];
  items?: PokemonSearchItem[];
  query?: string;
  suggested?: boolean;
};

export function getSearchHref(query: string) {
  return query ? `/search?${new URLSearchParams({ q: query })}` : "/search";
}

// Keep the first opened row as the return target throughout a run of entries.
export function getDetailNavigation(
  pathname: string,
  search: SearchPosition | null,
  overview: OverviewSnapshot | null,
  step: DetailStep | null,
): DetailNavigation {
  const active = step?.href === pathname ? step : null;
  const origin = active?.origin ?? pathname;
  const entry = { origin, direction: active?.direction };

  if (search && origin === `/${search.id}`) {
    return {
      ...entry,
      source: "search",
      href: getSearchHref(search.query),
      label: "Back to search",
      ids: search.items.map(({ id }) => id),
      items: search.items,
      query: search.query.trim(),
      suggested: search.suggested,
    };
  }
  if (overview?.returnTo && origin === `/${overview.returnTo.id}`) {
    return {
      ...entry,
      source: "overview",
      href: overview.filterKey ? `/?${overview.filterKey}` : "/",
      label: "Back to results",
      ids: overview.page.matchIds,
      items: overview.page.pokemons,
    };
  }
  return {
    ...entry,
    source: "direct",
    href: "/",
    label: "All Pokémon",
  };
}

export function getPokemonNeighbors(
  id: number,
  lastId: number,
  ids?: number[],
) {
  // A direct link and an unfiltered grid use the contiguous National Pokédex.
  const index = ids ? ids.indexOf(id) : id - 1;
  const total = ids?.length ?? lastId;
  if (index < 0 || index >= total || total <= 1) return null;

  return {
    previous: index > 0 ? (ids ? ids[index - 1] : id - 1) : undefined,
    next: index + 1 < total ? (ids ? ids[index + 1] : id + 1) : undefined,
    position: index + 1,
    total,
  };
}
