"use client";

import { useLayoutEffect, useRef } from "react";
import type { OverviewSnapshot } from "@/lib/pokemon-navigation";

type FocusTarget = "start" | "end" | { id: number; scrollTop?: number };

export function usePokemonPositionRestoration({
  page,
  returnTo,
}: OverviewSnapshot) {
  const gridRef = useRef<HTMLUListElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const endRef = useRef<HTMLParagraphElement>(null);
  const pending = useRef<FocusTarget | null>(returnTo ?? "start");

  function getScreen() {
    return gridRef.current?.closest(".pokedex-screen-content");
  }

  function getScrollTop() {
    return getScreen()?.scrollTop ?? 0;
  }

  function focusAfterLoad(firstId: number | undefined) {
    // Check before the last batch replaces the button with the end message.
    if (document.activeElement === buttonRef.current) {
      pending.current = firstId === undefined ? "end" : { id: firstId };
    }
  }

  useLayoutEffect(() => {
    const target = pending.current;
    if (target === null) return;

    // Restore after Next.js has applied its own route scroll handling.
    const frame = requestAnimationFrame(() => {
      pending.current = null;
      if (target === "end") {
        endRef.current?.focus();
        return;
      }

      const screen = getScreen();
      if (target === "start") {
        if (screen) screen.scrollTop = 0;
        return;
      }

      const link = gridRef.current?.querySelector<HTMLAnchorElement>(
        `a[href="/${target.id}"]`,
      );
      if (screen && target.scrollTop !== undefined)
        screen.scrollTop = target.scrollTop;
      link?.focus({ preventScroll: true });
      if (target.scrollTop === undefined)
        link?.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [page]);

  return { gridRef, buttonRef, endRef, getScrollTop, focusAfterLoad };
}
