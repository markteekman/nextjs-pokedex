export type SearchPosition = {
  query: string;
  id: number;
  scrollTop: number;
};

export function getSearchHref(query: string) {
  return query ? `/search?${new URLSearchParams({ q: query })}` : "/search";
}

export function getDetailBackLink(
  pathname: string,
  search: SearchPosition | null,
  overview: { filterKey: string; returnTo: { id: number } | null } | null,
) {
  if (search && pathname === `/${search.id}`) {
    return {
      href: getSearchHref(search.query),
      label: "Back to search",
      fromSearch: true,
    };
  }
  if (overview?.returnTo && pathname === `/${overview.returnTo.id}`) {
    return {
      href: overview.filterKey ? `/?${overview.filterKey}` : "/",
      label: "Back to results",
    };
  }
  return { href: "/", label: "All Pokémon" };
}
