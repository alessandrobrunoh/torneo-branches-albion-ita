import { getWeapons } from '../../../../lib/albion.js';

export async function GET(request) {
  try {
    const download = new URL(request.url).searchParams.has("download");
    const headers = { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" };
    if (download) headers["Content-Disposition"] = 'attachment; filename="albion-weapons.json"';
    return Response.json(await getWeapons(), { headers });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 502 });
  }
}
