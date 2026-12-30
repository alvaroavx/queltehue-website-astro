import type { APIRoute } from "astro";
export const GET: APIRoute = ({ site }) => {
  const urls = Object.keys(import.meta.glob("./**/*.astro"))
    .filter(
      (p) => !["./404.astro", "./home.astro", "./buscar.astro"].includes(p),
    )
    .map(
      (p) =>
        new URL(
          p
            .slice(1)
            .replace(/(\/index)?\.astro$/, "/")
            .replace(/\/+/g, "/"),
          site,
        ).href,
    );
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.map((url) => "<url><loc>" + url + "</loc></url>").join("") +
      "</urlset>",
    { headers: { "Content-Type": "application/xml" } },
  );
};
