// «¿Te sirvió?»: guarda un voto anónimo (POST) y da el resumen para el informe (GET).
// No se lee ni se guarda la IP, el navegador ni ninguna cabecera.
import { db } from '@/lib/db';
import Op from '@/lib/opiniones';
import fragmentos from '@/data/fragmentos.json';

const IDS = fragmentos.fragmentos.map((f) => f.id);
const SIN_CACHE = { 'Cache-Control': 'no-store' };

export async function POST(request) {
  // Solo se aceptan votos desde la propia página
  const origen = request.headers.get('origin');
  if (origen && origen !== request.nextUrl.origin) return Response.json({ ok: false }, { status: 403, headers: SIN_CACHE });

  const texto = await request.text();
  if (texto.length > Op.MAX_CUERPO) return Response.json({ ok: false }, { status: 413, headers: SIN_CACHE });
  let datos;
  try { datos = JSON.parse(texto); } catch { return Response.json({ ok: false }, { status: 400, headers: SIN_CACHE }); }
  const voto = Op.validar(datos, IDS);
  if (!voto) return Response.json({ ok: false }, { status: 400, headers: SIN_CACHE });

  try {
    await db().query('INSERT INTO opiniones (tipo, clave, util) VALUES ($1, $2, $3)', [voto.tipo, voto.clave, voto.util]);
    return Response.json({ ok: true }, { status: 201, headers: SIN_CACHE });
  } catch (e) {
    console.error('opinion: no se pudo guardar', e.message);
    return Response.json({ ok: false }, { status: 503, headers: SIN_CACHE });
  }
}

export async function GET() {
  try {
    const { rows } = await db().query(
      'SELECT tipo, clave, count(*) FILTER (WHERE util) AS si, count(*) FILTER (WHERE NOT util) AS no FROM opiniones GROUP BY tipo, clave ORDER BY tipo, clave'
    );
    return Response.json(Op.resumir(rows), { headers: { 'Cache-Control': 'public, max-age=60' } });
  } catch (e) {
    console.error('opinion: no se pudo leer', e.message);
    return Response.json({ ok: false }, { status: 503, headers: SIN_CACHE });
  }
}
