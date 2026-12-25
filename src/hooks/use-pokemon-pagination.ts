"use client";

import { useEffect, useRef, useState } from "react";
import { usePokemonOverview } from "@/components/pokemon-overview-provider";
import type { OverviewSnapshot } from "@/lib/pokemon-navigation";
import type { PokemonListPage } from "@/lib/pokemon-types";

type PaginationFeedback = {
  status: "idle" | "loading" | "success" | "error";
  message: string;
};

const idle: PaginationFeedback = { status: "idle", message: "" };

export function usePokemonPagination(
  initialPage: PokemonListPage,
  filterKey: string,
) {
  const { snapshot, saveSnapshot } = usePokemonOverview();
  const [overview, setOverview] = useState<OverviewSnapshot>(() =>
    snapshot?.filterKey === filterKey &&
    snapshot.page.total === initialPage.total
      ? snapshot
      : { filterKey, page: initialPage, returnTo: null },
  );
  const [{ status, message }, setFeedback] = useState(idle);
  const requestRef = useRef<AbortController | null>(null);
  const { page } = overview;

  useEffect(() => () => requestRef.current?.abort(), []);

  function cancelPendingPage() {
    // A pending page mustn't overwrite the row we're returning to.
    if (!requestRef.current) return;
    requestRef.current.abort();
    setFeedback(idle);
  }

  function rememberPosition(id: number, scrollTop: number) {
    cancelPendingPage();
    saveSnapshot({ filterKey, page, returnTo: { id, scrollTop } });
  }

  function clearOverview() {
    cancelPendingPage();
    saveSnapshot(null);
  }

  async function loadMore(onLoaded: (firstId: number | undefined) => void) {
    if (requestRef.current || page.nextCursor === null) return;

    const controller = new AbortController();
    requestRef.current = controller;
    setFeedback({ status: "loading", message: "Loading more Pokémon…" });

    try {
      const params = new URLSearchParams(filterKey);
      params.set("after", String(page.nextCursor));
      const response = await fetch(`/api/pokemon?${params}`, {
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(15_000),
        ]),
        cache: "no-store",
      });
      if (!response.ok)
        throw new Error(`Pokémon page failed: ${response.status}`);
      const batch: PokemonListPage = await response.json();
      if (controller.signal.aborted) return;

      const updated: PokemonListPage = {
        ...batch,
        // Only the first filtered page includes the full order for detail navigation.
        matchIds: page.matchIds,
        pokemons: [...page.pokemons, ...batch.pokemons],
      };
      onLoaded(batch.pokemons[0]?.id);
      const next = { filterKey, page: updated, returnTo: null };
      saveSnapshot(next);
      setOverview(next);
      setFeedback({
        status: "success",
        message: `${batch.pokemons.length} Pokémon added. Showing ${updated.pokemons.length} of ${updated.total}.`,
      });
    } catch {
      if (controller.signal.aborted) return;
      setFeedback({
        status: "error",
        message:
          "Couldn't load more Pokémon. Your existing entries are still available. Try again.",
      });
    } finally {
      requestRef.current = null;
    }
  }

  return {
    overview,
    isLoading: status === "loading",
    hasError: status === "error",
    message,
    loadMore,
    rememberPosition,
    clearOverview,
  };
}
