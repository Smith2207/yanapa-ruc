// Una vez al día (vercel.json, 8 a. m. en Perú): manda los avisos que tocan y borra lo vencido.
import { db } from '@/lib/db';
import Contable from '@/lib/contable';
import { A, motor, conCuidado, configurado, enviar, fallo, firmar, iguales, inicioDe, responder } from '@/lib/servidor';

export const maxDuration = 300;
const TOPE = 400; // Gmail permite 500 al día; el resto queda para códigos y confirmaciones

export const GET = conCuidado('cron', async (request) => {
  if (!process.env.CRON_SECRET || !iguales(request.headers.get('authorization') || '', 'Bearer ' + process.env.CRON_SECRET)) return fallo('permiso', 401);
  if (!configurado()) return fallo('apagado', 503);
  const hoy = A.hoyEnPeru(), inicio = inicioDe(request), limite = Date.now() + 270000;
  await db().query("DELETE FROM limites WHERE dia < current_date - 2");
  await db().query('DELETE FROM codigos WHERE vence < now()');
  await db().query('DELETE FROM enlaces WHERE vence < now()');
  await db().query('DELETE FROM sesiones WHERE vence < now()');
  await db().query("DELETE FROM enviados WHERE dia < current_date - 60");

  const porDigito = {};
  for (let d = 0; d < 10; d++) { const t = A.toca(d, hoy); if (t) porDigito[d] = { ...t, digito: d, hoy }; }
  const cuenta = { enviados: 0, fallidos: 0, pendientes: 0 };
  // Se aparta antes de enviar: aunque la tarea corra dos veces, nadie recibe el mismo aviso repetido
  const apartar = async (clave) => (await db().query('INSERT INTO enviados (clave) VALUES ($1) ON CONFLICT DO NOTHING', [clave])).rowCount === 1;
  const mandar = async (claves, para, mensaje, extra) => {
    if (cuenta.enviados + cuenta.fallidos >= TOPE || Date.now() > limite) { cuenta.pendientes++; await db().query('DELETE FROM enviados WHERE clave = ANY($1)', [claves]); return; }
    try { await enviar(para, mensaje, extra); cuenta.enviados++; } catch { cuenta.fallidos++; await db().query('DELETE FROM enviados WHERE clave = ANY($1)', [claves]); }
  };

  const digitos = Object.keys(porDigito).map(Number);
  if (digitos.length) {
    const { rows } = await db().query('SELECT a.id, a.correo, a.digito, a.nrus, c.negocio FROM avisos a LEFT JOIN cuentas c ON c.correo = a.correo WHERE a.digito = ANY($1) ORDER BY a.id', [digitos]);
    for (const a of rows) {
      const t = porDigito[a.digito], mio = a.negocio && Contable.paraAviso(motor, a.negocio, t.clave);
      if (mio?.pagado) continue; // ya lo marcó como declarado y pagado
      const clave = ['a', a.id, t.clave, t.tipo].join(':');
      if (!await apartar(clave)) continue;
      await mandar([clave], a.correo, A.vence(t, a.nrus, inicio, inicio + '/avisos#baja=' + firmar('baja', { id: a.id }), mio));
    }
    const cuentas = await db().query("SELECT id, correo, negocios FROM cuentas WHERE avisar AND negocios <> '[]'");
    for (const c of cuentas.rows) {
      const suyos = [...new Set(c.negocios.map((n) => n.digito))].filter((d) => d !== '' && porDigito[d]);
      const claves = [], nuevos = {};
      for (const d of suyos) { const t = porDigito[d], k = ['c', c.id, d, t.clave, t.tipo].join(':'); if (await apartar(k)) { claves.push(k); nuevos[d] = t; } }
      if (claves.length) await mandar(claves, c.correo, A.cartera(c.negocios.map((n, i) => ({ n, i })).filter(({ n }) => nuevos[n.digito]).map(({ n, i }) => ({ alias: n.alias || 'Negocio ' + (i + 1), ...nuevos[n.digito] })), inicio));
    }
  }
  return responder({ ok: true, hoy, ...cuenta });
});
