"use client";

import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { startTransition, useLayoutEffect, useRef, useState } from "react";
import { POKEMON_MAX_ID, parsePokemonId } from "@/lib/pokemon-id";
import {
  type DetailNavigation,
  type DetailStep,
  getDetailNavigation,
  getPokemonNeighbors,
} from "@/lib/pokemon-navigation";
import formatDexNumber from "@/utilities/format-dex-number";
import { usePokemonOverview } from "./pokemon-overview-provider";
import { ScreenLoader } from "./screen-loader";

export function PokemonDetailHeader({
  id,
  lastId = POKEMON_MAX_ID,
}: {
  id?: number;
  lastId?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { snapshot, searchPosition, step } = usePokemonOverview();
  const navigation = getDetailNavigation(
    pathname,
    searchPosition,
    snapshot,
    step,
  );
  const { direction, source } = navigation;
  // Keep the number and arrow targets in place while the next record loads.
  const entryId = id ?? (direction ? parsePokemonId(pathname.slice(1)) : null);
  const neighbors = entryId
    ? getPokemonNeighbors(entryId, lastId, navigation.ids)
    : null;
  const header = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const screen = header.current?.closest(".pokedex-screen-content");
    if (screen) screen.scrollTop = 0;
    if (!id || !direction) return;

    // Next replaces the detail route, including the link that had focus.
    const frame = requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      header.current
        ?.querySelector<HTMLElement>(`[data-step="${direction}"]`)
        ?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [id, direction]);

  return (
    <nav
      className="pokemon-detail-header"
      aria-label="Pokémon entries"
      ref={header}
      data-direction={direction}
    >
      {entryId ? (
        <div className="pokemon-detail-navigation">
          {neighbors && (
            <NeighborLink
              direction="previous"
              id={id ? neighbors.previous : undefined}
              navigation={navigation}
            />
          )}
          <p className="pokemon-detail-number">
            <span className="sr-only">National Pokédex entry </span>
            {formatDexNumber(entryId)}
            {!id && (
              <span className="sr-only" role="status">
                Loading Pokémon entry…
              </span>
            )}
          </p>
          {neighbors && (
            <NeighborLink
              direction="next"
              id={id ? neighbors.next : undefined}
              navigation={navigation}
            />
          )}
        </div>
      ) : (
        <ScreenLoader message="Loading Pokémon entry…" />
      )}
      <Link
        href={navigation.href}
        className="pokemon-detail-back"
        onNavigate={(event) => {
          // All the entries visited from this list share one history slot.
          if (source !== "direct") {
            event.preventDefault();
            router.back();
          }
        }}
      >
        <ArrowLeft size={14} aria-hidden="true" />
        {navigation.label}
      </Link>
      {neighbors && navigation.ids && (
        <p className="pokemon-detail-position">
          <span className="pokemon-detail-position-label">
            {navigation.suggested ? "Suggestion" : "Match"}{" "}
          </span>
          {neighbors.position} of {neighbors.total}
          {source === "search" && (
            <span className="pokemon-detail-query">
              {" "}
              for “{navigation.query}”
            </span>
          )}
        </p>
      )}
    </nav>
  );
}

function NeighborLink({
  direction,
  id,
  navigation,
}: {
  direction: DetailStep["direction"];
  id?: number;
  navigation: DetailNavigation;
}) {
  const { saveStep } = usePokemonOverview();
  const [prefetch, setPrefetch] = useState(false);
  const previous = direction === "previous";
  const Icon = previous ? ChevronLeft : ChevronRight;
  const label = previous ? "Previous Pokémon" : "Next Pokémon";

  if (!id) {
    return (
      <span
        className="pokemon-detail-step"
        data-step={direction}
        role="link"
        aria-disabled="true"
        aria-label={label}
        tabIndex={-1}
      >
        <Icon size={20} aria-hidden="true" />
      </span>
    );
  }

  const href = `/${id}`;
  const name = navigation.items?.find((item) => item.id === id)?.name;
  return (
    <Link
      href={href}
      replace={navigation.source !== "direct"}
      scroll={false}
      prefetch={prefetch}
      onPointerEnter={() => setPrefetch(true)}
      onFocus={() => setPrefetch(true)}
      onNavigate={() => {
        startTransition(() =>
          saveStep({ origin: navigation.origin, href, direction }),
        );
      }}
      className="pokemon-detail-step"
      data-step={direction}
      aria-label={`${label}, ${name ? name + ", " : ""}${formatDexNumber(id)}`}
    >
      <Icon size={20} aria-hidden="true" />
    </Link>
  );
}
