import assert from "node:assert/strict";
import test from "node:test";
import { ApolloClient, gql, HttpLink, InMemoryCache } from "@apollo/client";
import { CombinedGraphQLErrors, ServerError } from "@apollo/client/errors";
import imageCache from "../netlify/edge-functions/image-cache.ts";
import nextConfig from "../next.config.ts";
import { createCachedPokemonRequest } from "../src/lib/pokemon-cache.ts";
import {
  getPokemonFilterHref,
  getPokemonFilterKey,
  parsePokemonFilters,
} from "../src/lib/pokemon-filters.ts";
import { POKEMON_MAX_ID, parsePokemonId } from "../src/lib/pokemon-id.ts";
import {
  getDetailNavigation,
  getPokemonNeighbors,
  getSearchHref,
} from "../src/lib/pokemon-navigation.ts";
import { fetchPokemonApi, requestPokemon } from "../src/lib/pokemon-request.ts";
import {
  createPokemonSearch,
  getMatchRange,
} from "../src/lib/pokemon-search.ts";

// Stand in for Next's persistent cache: save fulfilled values, not rejections.
// These tests exercise our cache boundary, not Next's storage or revalidation.
function memoryCache(load) {
  const entries = new Map();
  return async (...args) => {
    const key = JSON.stringify(args);
    if (!entries.has(key)) entries.set(key, await load(...args));
    return entries.get(key);
  };
}

test("detail IDs accept catalog boundaries and reject invalid or noncanonical paths", () => {
  for (const id of [1, 25, 649]) {
    assert.equal(parsePokemonId(String(id)), id);
  }
  for (const value of [
    "",
    "0",
    "-1",
    "650",
    "2147483648",
    "9007199254740993",
    "01",
    "+1",
    "1.0",
    "1.5",
    "1e2",
    "0x1",
    " 1",
    "1 ",
    "1\n",
    "bulbasaur",
    "NaN",
    "Infinity",
  ]) {
    assert.equal(
      parsePokemonId(value),
      null,
      `Reject ${JSON.stringify(value)}`,
    );
  }
});

test("filters discard unknown values and share one canonical URL/cache key", () => {
  const filters = parsePokemonFilters({
    generation: ["5", "1", "5", "99"],
    type: ["water", "fire", "water", "unknown"],
  });
  assert.deepEqual(filters, {
    generations: [1, 5],
    types: ["fire", "water"],
  });
  const key = "generation=1&generation=5&type=fire&type=water";
  assert.equal(getPokemonFilterKey(filters), key);
  assert.equal(getPokemonFilterHref(filters), `/?${key}`);
  assert.deepEqual(parsePokemonFilters(new URLSearchParams(key)), filters);
  assert.equal(getPokemonFilterHref(parsePokemonFilters({})), "/");
});

test("direct name matches outrank fuzzy guesses and preserve order within groups", () => {
  const search = createPokemonSearch([
    { id: 4, name: "Charmander" },
    { id: 6, name: "Charizard" },
    { id: 25, name: "Pikachu" },
    { id: 68, name: "Machamp" },
    { id: 78, name: "Rapidash" },
    { id: 113, name: "Chansey" },
    { id: 150, name: "Mewtwo" },
    { id: 151, name: "Mew" },
    { id: 390, name: "Chimchar" },
  ]);
  const ids = (query) => search(query).items.map((item) => item.id);
  assert.deepEqual(ids(" MeW "), [151, 150]);
  assert.deepEqual(ids("cha"), [4, 6, 113, 68, 390]);
  assert.deepEqual(ids("char"), [4, 6, 390]);
  assert.deepEqual(ids("pika"), [25]);
  assert.equal(search("pika").suggested, false);
  assert.equal(search("pikchu").suggested, true);
  assert.equal(ids("pikchu")[0], 25);
  assert.equal(getMatchRange("Pikachu", "pikchu"), null);
});

test("numbers match the whole ID and name highlights preserve the original spelling", () => {
  const search = createPokemonSearch([
    { id: 2, name: "Ivysaur" },
    { id: 25, name: "Pikachu" },
    { id: 29, name: "Nidoran♀" },
    { id: 32, name: "Nidoran♂" },
    { id: 83, name: "Farfetch’d" },
    { id: 122, name: "Mr. Mime" },
    { id: 233, name: "Porygon2" },
    { id: 250, name: "Ho-Oh" },
  ]);
  for (const q of ["25", "0025", "#25", " #0025 "]) {
    assert.deepEqual(search(q).items, [{ id: 25, name: "Pikachu" }]);
  }
  for (const q of ["", "  ", "#", "0", "650", "-25", "#25a", "!!!"]) {
    assert.deepEqual(search(q).items, []);
  }
  for (const [q, name] of [
    ["nidoran f", "Nidoran♀"],
    ["nidoran♂", "Nidoran♂"],
    ["farfetch'd", "Farfetch’d"],
    ["mr mime", "Mr. Mime"],
    ["porygon2", "Porygon2"],
  ]) {
    assert.deepEqual(
      search(q).items.map((item) => item.name),
      [name],
    );
    assert.deepEqual(getMatchRange(name, q), { start: 0, end: name.length });
  }
  assert.deepEqual(getMatchRange("Mr. Mime", "mime"), { start: 4, end: 8 });
  assert.deepEqual(getMatchRange("#0025", "25"), { start: 3, end: 5 });
});

test("search, filtered results and direct entry links keep their own return destinations", () => {
  const search = {
    query: "#0025",
    id: 25,
    scrollTop: 140,
    items: [{ id: 25, name: "Pikachu" }],
    suggested: false,
  };
  const grid = {
    filterKey: "type=electric",
    returnTo: { id: 25 },
    page: { matchIds: [25, 26], pokemons: [] },
  };
  assert.equal(getSearchHref(""), "/search");
  assert.equal(getSearchHref("Mr. Mime"), "/search?q=Mr.+Mime");
  const result = getDetailNavigation("/25", search, grid, null);
  assert.equal(result.href, "/search?q=%230025");
  assert.equal(result.label, "Back to search");
  assert.equal(result.source, "search");
  assert.equal(getPokemonNeighbors(25, POKEMON_MAX_ID, result.ids), null);
  const filtered = getDetailNavigation("/25", null, grid, null);
  assert.equal(filtered.href, "/?type=electric");
  assert.equal(filtered.label, "Back to results");
  const direct = getDetailNavigation("/26", search, grid, {
    origin: "/25",
    href: "/27",
    direction: "next",
  });
  assert.equal(direct.href, "/");
  assert.equal(direct.label, "All Pokémon");
  assert.equal(direct.direction, undefined);
  assert.equal(direct.ids, undefined);
});

test("National order crosses grid pages and stops at both ends", () => {
  const grid = {
    filterKey: "",
    returnTo: { id: 36 },
    page: { pokemons: [], total: POKEMON_MAX_ID, nextCursor: 36 },
  };
  const { ids } = getDetailNavigation("/36", null, grid, null);
  assert.equal(getPokemonNeighbors(36, POKEMON_MAX_ID, ids).next, 37);
  assert.equal(getPokemonNeighbors(1, POKEMON_MAX_ID).previous, undefined);
  assert.equal(
    getPokemonNeighbors(POKEMON_MAX_ID, POKEMON_MAX_ID).next,
    undefined,
  );
  assert.equal(getPokemonNeighbors(9, 9).next, undefined);
  assert.equal(getPokemonNeighbors(4, POKEMON_MAX_ID, [1, 2, 3]), null);
  assert.equal(getPokemonNeighbors(4, POKEMON_MAX_ID, [4]), null);
});

test("stepping follows ranked matches even when the next ID is lower, and keeps the original row", () => {
  const search = createPokemonSearch([
    { id: 6, name: "Charizard" },
    { id: 68, name: "Machamp" },
    { id: 113, name: "Chansey" },
    { id: 390, name: "Chimchar" },
  ]);
  const position = Object.freeze({
    query: "cha",
    id: 113,
    scrollTop: 140,
    ...search("cha"),
  });
  const first = getDetailNavigation("/113", position, null, null);
  assert.deepEqual(getPokemonNeighbors(113, POKEMON_MAX_ID, first.ids), {
    previous: 6,
    next: 68,
    position: 2,
    total: 4,
  });
  const second = getDetailNavigation("/68", position, null, {
    origin: first.origin,
    href: "/68",
    direction: "next",
  });
  assert.equal(second.direction, "next");
  assert.equal(getPokemonNeighbors(68, POKEMON_MAX_ID, second.ids).next, 390);
  const last = getDetailNavigation("/390", position, null, {
    origin: second.origin,
    href: "/390",
    direction: "next",
  });
  assert.equal(last.origin, "/113");
  assert.equal(last.href, "/search?q=cha");
  assert.equal(
    getPokemonNeighbors(390, POKEMON_MAX_ID, last.ids).next,
    undefined,
  );
  assert.equal(position.scrollTop, 140);
});

test("typo suggestions keep their displayed order and original query", () => {
  const search = createPokemonSearch([
    { id: 29, name: "Nidoran♀" },
    { id: 30, name: "Nidorina" },
    { id: 32, name: "Nidoran♂" },
    { id: 33, name: "Nidorino" },
  ]);
  const query = "nidur";
  const results = search(query);
  const position = { ...results, query, id: results.items[0].id, scrollTop: 0 };
  const nav = getDetailNavigation(`/${position.id}`, position, null, null);
  assert.equal(nav.suggested, true);
  assert.equal(nav.href, "/search?q=nidur");
  assert.equal(
    getPokemonNeighbors(position.id, POKEMON_MAX_ID, nav.ids).next,
    results.items[1].id,
  );
});

test("sparse filters preserve their full order beyond loaded cards and when stepping back", () => {
  const grid = {
    filterKey: "generation=1&type=fire",
    page: {
      pokemons: [{ id: 4 }, { id: 5 }, { id: 6 }],
      matchIds: [4, 5, 6, 37, 38],
      nextCursor: 6,
      total: 5,
    },
    returnTo: { id: 6, scrollTop: 480 },
  };
  const first = getDetailNavigation("/6", null, grid, null);
  assert.equal(getPokemonNeighbors(6, POKEMON_MAX_ID, first.ids).next, 37);
  const next = getDetailNavigation("/37", null, grid, {
    origin: first.origin,
    direction: "next",
    href: "/37",
  });
  assert.deepEqual(getPokemonNeighbors(37, POKEMON_MAX_ID, next.ids), {
    previous: 6,
    next: 38,
    position: 4,
    total: 5,
  });
  const previous = getDetailNavigation("/6", null, grid, {
    origin: next.origin,
    direction: "previous",
    href: "/6",
  });
  assert.equal(previous.direction, "previous");
  assert.equal(previous.href, "/?generation=1&type=fire");
  assert.deepEqual(grid.returnTo, { id: 6, scrollTop: 480 });
});

test("Netlify matches the Next.js cache lifetime only for successful or revalidated artwork", async () => {
  const url = new URL("https://example.invalid/_next/image");
  url.searchParams.set(
    "url",
    "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/1.png",
  );
  const artwork = new Request(url);
  const ttl = nextConfig.images.minimumCacheTTL;
  assert.equal(ttl, 7 * 24 * 60 * 60);
  for (const [status, type, cacheable] of [
    [200, "image/webp", true],
    [304, "", true],
    [200, "text/html", false],
    [404, "image/png", false],
    [503, "text/plain", false],
  ]) {
    const response = await imageCache(artwork, {
      async next(options) {
        assert.equal(options.sendConditionalRequest, true);
        return new Response(null, {
          status,
          headers: { "Content-Type": type, "Cache-Control": "max-age=300" },
        });
      },
    });
    assert.equal(response.status, status);
    assert.equal(
      response.headers.get("Cache-Control"),
      cacheable ? `public, max-age=${ttl}, must-revalidate` : "max-age=300",
    );
  }

  url.searchParams.set("url", "/footprint-assets/1.png");
  assert.equal(
    await imageCache(new Request(url), { next: assert.fail }),
    undefined,
  );
});

test("successful cache results are reused without mixing Pokémon IDs", async (t) => {
  const request = t.mock.fn(async (id) => ({
    status: "success",
    data: { id },
  }));
  const load = createCachedPokemonRequest(request, ["detail"], memoryCache);

  assert.deepEqual(await load(1), { status: "success", data: { id: 1 } });
  assert.deepEqual(await load(2), { status: "success", data: { id: 2 } });
  assert.deepEqual(await load(1), { status: "success", data: { id: 1 } });
  assert.equal(request.mock.callCount(), 2);
});

test("an unavailable cache result can recover and the recovered data is reused", async (t) => {
  let available = false;
  const request = t.mock.fn(async () =>
    available ? { status: "success", data: [] } : { status: "unavailable" },
  );
  const load = createCachedPokemonRequest(request, ["overview"], memoryCache);

  assert.deepEqual(await load(), { status: "unavailable" });
  available = true;
  assert.deepEqual(await load(), { status: "success", data: [] });
  assert.deepEqual(await load(), { status: "success", data: [] });
  assert.equal(request.mock.callCount(), 2);
});

test("request handling recovers from outages but preserves application errors", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("Connection failed");
  });

  assert.deepEqual(
    await requestPokemon(() => fetchPokemonApi("https://example.invalid")),
    { status: "unavailable" },
  );
  for (const status of [408, 429, 503]) {
    const error = new ServerError("Service unavailable", {
      response: new Response(null, { status }),
      bodyText: "",
    });
    assert.deepEqual(
      await requestPokemon(async () => {
        throw error;
      }),
      { status: "unavailable" },
    );
  }

  for (const error of [
    new Error("Application bug"),
    new CombinedGraphQLErrors({ errors: [{ message: "Invalid query" }] }),
  ]) {
    await assert.rejects(
      requestPokemon(async () => {
        throw error;
      }),
      (caught) => caught === error,
    );
  }
});

test("a response-body disconnect becomes unavailable and a retry can succeed", async (t) => {
  t.mock.method(console, "error", () => {});
  let disconnected = true;
  t.mock.method(globalThis, "fetch", async () => {
    if (!disconnected) {
      return Response.json({ data: { pokemon: { id: 1 } } });
    }
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"data":'));
        },
        pull(controller) {
          controller.error(new TypeError("Connection terminated mid-body"));
        },
      }),
      { headers: { "content-type": "application/json" } },
    );
  });
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new HttpLink({
      uri: "https://example.invalid",
      fetch: fetchPokemonApi,
    }),
  });
  t.after(() => client.stop());
  const request = () =>
    requestPokemon(() =>
      client.query({
        query: gql`
          query TestPokemon {
            pokemon {
              id
            }
          }
        `,
        fetchPolicy: "no-cache",
      }),
    );

  assert.deepEqual(await request(), { status: "unavailable" });
  disconnected = false;
  assert.deepEqual(await request(), {
    status: "success",
    data: { pokemon: { id: 1 } },
  });
});
