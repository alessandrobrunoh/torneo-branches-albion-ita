import { getBattles, normalizeRegion } from '../../../../lib/albion.js';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const limit = Number(searchParams.get('limit') ?? 20);
  const offset = Number(searchParams.get('offset') ?? 0);
  let region;
  try { region = normalizeRegion(searchParams.get('region') ?? 'eu'); } catch {
    return Response.json({ error: 'Regione non valida' }, { status: 400 });
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 50 || !Number.isInteger(offset) || offset < 0 || offset + limit > 10000) {
    return Response.json({ error: 'Paginazione non valida' }, { status: 400 });
  }
  try {
    return Response.json(await getBattles(region, { limit, offset }));
  } catch {
    return Response.json({ error: 'Battle board non disponibili' }, { status: 502 });
  }
}
