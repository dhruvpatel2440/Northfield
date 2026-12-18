export function publicSiteConfiguration() {
  try {
    const url = new URL(process.env["NORTHFIELD_APP_ORIGIN"] ?? "");
    const origin = url.origin;
    const indexable =
      process.env["NORTHFIELD_PUBLIC_INDEXING"] === "1" &&
      process.env["NODE_ENV"] === "production" &&
      url.protocol === "https:" &&
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash;
    return { origin, indexable };
  } catch {
    return { origin: "", indexable: false };
  }
}
export const publicPaths = [
  "/",
  "/work",
  "/services/web",
  "/services/design",
  "/market",
  "/pricing",
  "/about",
  "/book",
  "/start",
  "/legal",
];
export function publicPage(pathname: string) {
  return (
    publicPaths.includes(pathname) ||
    /^\/market\/[a-z0-9][a-z0-9-]{1,79}$/.test(pathname) ||
    /^\/market\/collections\/(cafe|festival|wedding|campus)$/.test(pathname) ||
    /^\/work\/[a-z0-9][a-z0-9-]{1,79}$/.test(pathname)
  );
}
export function secureResponse(request: Request, response: Response) {
  const headers = new Headers(response.headers),
    url = new URL(request.url),
    configuration = publicSiteConfiguration();
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (!headers.has("Content-Security-Policy"))
    headers.set(
      "Content-Security-Policy",
      "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
    );
  if (
    !configuration.indexable ||
    !publicPage(url.pathname) ||
    response.status >= 400
  )
    headers.set("X-Robots-Tag", "noindex, nofollow");
  if (configuration.indexable && url.origin === configuration.origin)
    headers.set("Strict-Transport-Security", "max-age=15552000");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
export async function discoveryResponse(pathname: string) {
  const config = publicSiteConfiguration();
  if (pathname === "/robots.txt") {
    return new Response(
      config.indexable
        ? `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /space\nDisallow: /console\nDisallow: /login\nDisallow: /register\nDisallow: /checkout\nDisallow: /cart\nSitemap: ${config.origin}/sitemap.xml\n`
        : "User-agent: *\nDisallow: /\n",
      {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache",
        },
      },
    );
  }
  if (!config.indexable)
    return new Response(
      "Sitemap is available after public indexing is enabled.",
      { status: 404 },
    );
  const { publicPortfolio, publicMarket } = await import("./studio.server");
  const [projects, products] = await Promise.all([
    publicPortfolio(),
    publicMarket(),
  ]);
  const { selectedWork } = await import("./selected-work");
  const urls = [
    ...publicPaths,
    ...selectedWork(projects).map((project) => "/work/" + project.slug),
    ...products.map((product) => "/market/" + product.slug),
  ];
  const escape = (value: string) =>
    value.replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&apos;",
        })[char]!,
    );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((path) => `<url><loc>${escape(config.origin + path)}</loc></url>`).join("")}</urlset>`,
    {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    },
  );
}
