"use client";

import { useSyncExternalStore } from "react";
import { getSearchHref } from "@/lib/pokemon-navigation";

const CHANGE_EVENT = "pokedex-search-change";

function subscribe(callback: () => void) {
  window.addEventListener("popstate", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("popstate", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function readQuery() {
  return new URLSearchParams(window.location.search).get("q") ?? "";
}

// Keep /search statically renderable and avoid a navigation for each edit.
export function useSearchQuery() {
  return useSyncExternalStore(subscribe, readQuery, () => "");
}

export function replaceSearchQuery(value: string) {
  window.history.replaceState(null, "", getSearchHref(value));
  // replaceState doesn't emit popstate.
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
