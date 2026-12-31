// The address of every page, for search engines. robots.txt points to it.
import type { APIRoute } from 'astro'
import { addressOf, HOME } from '../data/address'
import { DOCS, docsAddress } from '../data/docs/pages'
import { juices } from '../data/juices'

const PATHS = [addressOf(HOME), '/get-started/', ...DOCS.map(({ id }) => docsAddress(id)), ...juices.map(({ name }) => addressOf(name))]

/** The list, in the sitemap format. */
export const GET: APIRoute = ({ site }) =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PATHS.map((path) => `<url><loc>${new URL(path, site)}</loc></url>`).join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  )
