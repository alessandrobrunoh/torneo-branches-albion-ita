import { getBattle, normalizeRegion } from '../../../../../lib/albion.js';

export async function GET(request, { params }) {
  const { searchParams } = new URL(request.url);
  const { id } = await params;
  if (!/^\d{1,15}$/.test(id)) return Response.json({ error: 'ID non valido' }, { status: 400 });
  let region;
  try { region = normalizeRegion(searchParams.get('region') ?? 'eu'); } catch {
    return Response.json({ error: 'Regione non valida' }, { status: 400 });
  }
  try {
    return Response.json(await getBattle(region, id));
  } catch {
    return Response.json({ error: 'Battle board non disponibile' }, { status: 502 });
  }
}
