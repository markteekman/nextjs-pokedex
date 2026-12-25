"use client";

import Link from "next/link";
import { PokedexPageHeader } from "@/components/pokedex-page-header";
import { usePokemonPagination } from "@/hooks/use-pokemon-pagination";
import { usePokemonPositionRestoration } from "@/hooks/use-pokemon-position-restoration";
import {
  getPokemonFilterHref,
  getPokemonFilterKey,
  getPokemonFilterSummary,
  hasPokemonFilters,
  type PokemonFilters,
} from "@/lib/pokemon-filters";
import type { PokemonListPage } from "@/lib/pokemon-types";
import { PokeSlot } from "./pokeslot";

// Two full rows on desktop, three on the compact grid.
const EAGER_ARTWORK_COUNT = 6;

export default function PokemonIndex({
  initialPage,
  filters,
}: {
  initialPage: PokemonListPage;
  filters: PokemonFilters;
}) {
  const filterKey = getPokemonFilterKey(filters);
  const filtersActive = hasPokemonFilters(filters);
  const {
    overview,
    isLoading,
    hasError,
    message,
    loadMore,
    rememberPosition,
    clearOverview,
  } = usePokemonPagination(initialPage, filterKey);
  const { gridRef, buttonRef, endRef, getScrollTop, focusAfterLoad } =
    usePokemonPositionRestoration(overview);
  const { page } = overview;

  return (
    <div className="pokedex-index">
      <PokedexPageHeader
        title="National Pokédex"
        trailing={
          <>
            {String(page.pokemons.length).padStart(3, "0")} / {page.total}{" "}
            {page.total === 1 ? "entry" : "entries"}
          </>
        }
      />
      {filtersActive && (
        <div className="pokedex-filter-controls">
          <p className="pokedex-filter-summary">
            {getPokemonFilterSummary(filters)}
          </p>
          <div className="pokedex-filter-links">
            <Link
              href={getPokemonFilterHref(filters, "/filter")}
              className="pokedex-filter-button"
            >
              Edit filters
            </Link>
            <Link
              href="/"
              onNavigate={clearOverview}
              className="pokedex-filter-button"
            >
              Remove filters
            </Link>
          </div>
        </div>
      )}
      {page.pokemons.length === 0 && (
        <p role="status" className="pokedex-filter-empty">
          {filtersActive
            ? "No Pokémon match these filters. Try changing or removing them."
            : "No Pokémon found. Try looking in the tall grass."}
        </p>
      )}
      <ul
        id="pokemon-list"
        ref={gridRef}
        className="pokedex-grid grid grid-cols-2 lg:grid-cols-3"
        aria-busy={isLoading}
      >
        {page.pokemons.map((pokemon, index) => (
          <PokeSlot
            key={pokemon.id}
            id={pokemon.id}
            name={pokemon.name}
            types={pokemon.types}
            src={pokemon.spriteUrl}
            eager={index < EAGER_ARTWORK_COUNT}
            onNavigate={() => rememberPosition(pokemon.id, getScrollTop())}
          />
        ))}
      </ul>
      <div className="pokedex-pagination">
        {page.nextCursor !== null ? (
          <button
            ref={buttonRef}
            type="button"
            className="pokedex-load-more"
            aria-controls="pokemon-list"
            aria-disabled={isLoading}
            onClick={() => loadMore(focusAfterLoad)}
          >
            {hasError ? "Try again" : "Load more Pokémon"}
          </button>
        ) : page.pokemons.length > 0 ? (
          <p ref={endRef} tabIndex={-1} className="pokedex-pagination-end">
            All {page.pokemons.length} {filtersActive ? "matching " : ""}Pokémon
            loaded.
          </p>
        ) : null}
        <p className="pokedex-load-status" role="status" aria-atomic="true">
          {message}
        </p>
        {page.nextCursor !== null && (
          <noscript>Enable JavaScript to load more Pokémon.</noscript>
        )}
      </div>
    </div>
  );
}
