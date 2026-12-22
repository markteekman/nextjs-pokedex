// Netlify Image CDN serves /_next/image with the remote source's cache headers.
// Match Next's seven-day browser cache for PokéAPI artwork on this host.
export const config = { path: "/_next/image", onError: "bypass" };

type Context = {
  next(options: { sendConditionalRequest: boolean }): Promise<Response>;
};

export default async function imageCache(request: Request, context: Context) {
  const src = new URL(request.url).searchParams.get("url");
  if (!src?.startsWith("https://raw.githubusercontent.com/PokeAPI/sprites/")) {
    return;
  }

  const response = await context.next({ sendConditionalRequest: true });
  if (
    response.status === 304 ||
    (response.status === 200 &&
      response.headers.get("content-type")?.startsWith("image/"))
  ) {
    response.headers.set(
      "Cache-Control",
      "public, max-age=604800, must-revalidate",
    );
  }
  return response;
}
