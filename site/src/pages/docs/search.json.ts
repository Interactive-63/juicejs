// Everything the docs' search looks through, loaded the first time somebody searches.
import type { APIRoute } from 'astro'
import { THINGS } from '../../data/docs/things'

/** The list, in the order that breaks a tie. */
export const GET: APIRoute = () => new Response(JSON.stringify(THINGS), { headers: { 'Content-Type': 'application/json' } })
