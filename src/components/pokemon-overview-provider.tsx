"use client";

import { createContext, type ReactNode, useContext, useState } from "react";
import type {
  DetailStep,
  OverviewSnapshot,
  SearchPosition,
} from "@/lib/pokemon-navigation";

const OverviewContext = createContext<{
  snapshot: OverviewSnapshot | null;
  saveSnapshot: (snapshot: OverviewSnapshot | null) => void;
  searchPosition: SearchPosition | null;
  saveSearchPosition: (position: SearchPosition) => void;
  step: DetailStep | null;
  saveStep: (step: DetailStep) => void;
} | null>(null);

// The shared layout keeps this state alive during client-side navigation.
export function PokemonOverviewProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<OverviewSnapshot | null>(null);
  const [step, saveStep] = useState<DetailStep | null>(null);
  const [searchPosition, setSearchPosition] = useState<SearchPosition | null>(
    null,
  );

  function saveSearchPosition(position: SearchPosition) {
    saveStep(null);
    setSearchPosition(position);
  }

  function saveSnapshot(next: OverviewSnapshot | null) {
    // A grid visit takes precedence even if search opened the same Pokémon.
    saveStep(null);
    setSearchPosition(null);
    setSnapshot(next);
  }

  return (
    <OverviewContext
      value={{
        snapshot,
        saveSnapshot,
        searchPosition,
        saveSearchPosition,
        step,
        saveStep,
      }}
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
