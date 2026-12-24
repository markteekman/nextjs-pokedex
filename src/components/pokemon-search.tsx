"use client";

import { ChevronRight, SearchIcon, X } from "lucide-react";
import Link from "next/link";
import {
  type RefObject,
  useContext,
  useDeferredValue,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  Autocomplete,
  Button,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  ListStateContext,
  SearchField,
  Text,
} from "react-aria-components";
import { PokedexPageHeader } from "@/components/pokedex-page-header";
import { useDebounce } from "@/hooks/use-debounce";
import { replaceSearchQuery, useSearchQuery } from "@/hooks/use-search-query";
import type { SearchPosition } from "@/lib/pokemon-navigation";
import { createPokemonSearch, getMatchRange } from "@/lib/pokemon-search";
import type { PokemonSearchItem } from "@/lib/pokemon-types";
import formatDexNumber from "@/utilities/format-dex-number";
import { usePokemonOverview } from "./pokemon-overview-provider";

export default function PokemonSearch({
  pokemons,
}: {
  pokemons: PokemonSearchItem[];
}) {
  const value = useSearchQuery();
  // Keep the text field responsive while React builds hundreds of rows.
  const deferredValue = useDeferredValue(value);
  const query = value.trim() ? deferredValue.trim() : "";
  const updating = value !== deferredValue;
  const [searchKey, resetAutocomplete] = useReducer((key) => key + 1, 0);
  const { searchPosition, saveSearchPosition } = usePokemonOverview();
  // Capture on entry only. Saving a row on the way out mustn't refocus it.
  const [position, setPosition] = useState(searchPosition);
  const returnTo = position?.query === deferredValue ? position : null;
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const search = useMemo(() => createPokemonSearch(pokemons), [pokemons]);
  const { items, suggested } = useMemo(() => search(query), [search, query]);
  const count = items.length;
  const resultCount = suggested
    ? `${count} ${count === 1 ? "suggestion" : "suggestions"}`
    : `${count} ${count === 1 ? "match" : "matches"}`;
  // Update the screen immediately and wait for a typing pause to announce it.
  const announcement = useDebounce(
    query ? `${resultCount} for ${query}` : "",
    250,
  );

  function changeQuery(next: string) {
    setPosition(null);
    if (listRef.current) listRef.current.scrollTop = 0;
    replaceSearchQuery(next);
  }

  function resetFocus() {
    // Drop the previous active option and any pending React Aria announcement.
    resetAutocomplete();
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  return (
    <div className="pokemon-search flex h-full min-h-0 flex-col">
      <PokedexPageHeader
        title="Search"
        className="shrink-0"
        trailing={
          query
            ? resultCount
            : `${pokemons.length} ${pokemons.length === 1 ? "entry" : "entries"}`
        }
      />
      <Autocomplete
        key={searchKey}
        inputValue={value}
        onInputChange={changeQuery}
      >
        <SearchField className="pokemon-search-field" onClear={resetFocus}>
          {({ isEmpty }) => (
            <>
              <Label className="pokemon-search-label">
                Pokémon name or number
              </Label>
              <div className="pokemon-search-input-wrap">
                <SearchIcon size={18} aria-hidden="true" />
                <Input
                  ref={inputRef}
                  className="pokemon-search-input"
                  placeholder="Pikachu or #0025"
                />
                <Button
                  slot={null}
                  aria-label="Clear search"
                  onPress={() => {
                    changeQuery("");
                    resetFocus();
                  }}
                  className={
                    isEmpty
                      ? "pokemon-search-clear invisible"
                      : "pokemon-search-clear"
                  }
                >
                  <span className="sr-only">Clear input</span>
                  <X size={18} aria-hidden="true" />
                </Button>
              </div>
            </>
          )}
        </SearchField>
        {query && (
          <ListBox
            ref={listRef}
            aria-label="Pokémon results list"
            aria-busy={updating}
            items={items}
            dependencies={[deferredValue, returnTo]}
            className="pokemon-search-results"
            renderEmptyState={() => (
              <p className="pokemon-search-empty">
                No matches. Try another name or Pokédex number.
              </p>
            )}
          >
            {(pokemon) => (
              <ListBoxItem
                id={pokemon.id}
                textValue={pokemon.name}
                href={`/${pokemon.id}`}
                data-returned={returnTo?.id === pokemon.id || undefined}
                render={(domProps) =>
                  "href" in domProps ? (
                    <Link
                      {...domProps}
                      prefetch={false}
                      onNavigate={(event) => {
                        // Never open a previous match while the next set is rendering.
                        if (inputRef.current?.value !== deferredValue) {
                          event.preventDefault();
                          return;
                        }
                        saveSearchPosition({
                          query: deferredValue,
                          id: pokemon.id,
                          items,
                          suggested,
                          scrollTop: listRef.current?.scrollTop ?? 0,
                        });
                      }}
                    />
                  ) : (
                    <div {...domProps} />
                  )
                }
                className="pokemon-search-result"
              >
                {returnTo?.id === pokemon.id && (
                  <RestoreSearchPosition
                    position={returnTo}
                    listRef={listRef}
                    inputRef={inputRef}
                  />
                )}
                <ChevronRight
                  size={14}
                  className="pokemon-search-selection"
                  aria-hidden="true"
                />
                <Text slot="label" className="pokemon-search-name">
                  <Match text={pokemon.name} query={query} />
                </Text>
                <Text slot="description" className="pokemon-search-number">
                  <span className="sr-only">National Pokédex entry </span>
                  <Match text={formatDexNumber(pokemon.id)} query={query} />
                </Text>
              </ListBoxItem>
            )}
          </ListBox>
        )}
        {!query && (
          <p className="pokemon-search-hint">
            Try a name or a number from 1 to {pokemons.length}.
          </p>
        )}
        <p role="status" aria-atomic="true" className="sr-only">
          {announcement}
        </p>
      </Autocomplete>
    </div>
  );
}

function Match({ text, query }: { text: string; query: string }) {
  const range = getMatchRange(text, query);
  if (!range) return text;
  return (
    <>
      {text.slice(0, range.start)}
      <mark className="pokemon-search-match">
        {text.slice(range.start, range.end)}
      </mark>
      {text.slice(range.end)}
    </>
  );
}

// Mount inside the returned item so React Aria has built the collection.
function RestoreSearchPosition({
  position,
  listRef,
  inputRef,
}: {
  position: SearchPosition;
  listRef: RefObject<HTMLDivElement | null>;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const manager = useContext(ListStateContext)?.selectionManager;
  const restored = useRef(false);
  useLayoutEffect(() => {
    if (!manager || restored.current) return;
    const frame = requestAnimationFrame(() => {
      if (!listRef.current) return;
      restored.current = true;
      listRef.current.scrollTop = position.scrollTop;
      manager.setFocusedKey(position.id);
      // Touch users can continue browsing without summoning the software keyboard.
      if (!window.matchMedia("(pointer: coarse)").matches) {
        inputRef.current?.focus({ preventScroll: true });
        manager.setFocused(true);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [manager, inputRef, listRef, position]);
  return null;
}
