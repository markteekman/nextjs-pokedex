"use client";

import { createContext, type ReactNode, useContext, useState } from "react";
import type { SearchPosition } from "@/lib/pokemon-navigation";
import type { PokemonListPage } from "@/lib/pokemon-types";

export type OverviewSnapshot = {
  filterKey: string;
  page: PokemonListPage;
  returnTo: { id: number; scrollTop: number } | null;
};

const OverviewContext = createContext<{
  snapshot: OverviewSnapshot | null;
  saveSnapshot: (snapshot: OverviewSnapshot | null) => void;
  searchPosition: SearchPosition | null;
  saveSearchPosition: (position: SearchPosition | null) => void;
} | null>(null);

// The shared layout keeps this state alive during client-side navigation.
export function PokemonOverviewProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<OverviewSnapshot | null>(null);
  const [searchPosition, saveSearchPosition] = useState<SearchPosition | null>(
    null,
  );

  function saveSnapshot(next: OverviewSnapshot | null) {
    // A grid visit takes precedence even if search opened the same Pokémon.
    saveSearchPosition(null);
    setSnapshot(next);
  }

  return (
    <OverviewContext
      value={{ snapshot, saveSnapshot, searchPosition, saveSearchPosition }}
    >
      {children}
    </OverviewContext>
  );
}

export function usePokemonOverview() {
  const context = useContext(OverviewContext);
  if (!context) throw new Error("Pokémon overview provider is missing.");
  return context;
}
