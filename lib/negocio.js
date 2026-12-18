'use client';
// Lo que toda pantalla del negocio necesita saber: qué régimen paga, qué mes toca y qué está vencido.
// Todas las pantallas del sistema salen de aquí, para que nunca digan cosas distintas.
import { cronograma, motor } from './datos';
import { claveMes, cuando, fechaSinAnio, hace, hoyISO, mayuscula, mesAnterior, nombreMes } from './util';
import Contable from './contable';
import { useApp } from '@/components/ui';


export function useNegocio() {
  const { perfil } = useApp();
  if (!perfil.activo) return null;
  const hoy = hoyISO(), r = perfil.resultado;
  const reg = r.regimen === 'RER_RMT' ? perfil.regPago : r.regimen;
  const negocio = { reg, cuentas: perfil.cuentas, totales: perfil.totales, saldos: perfil.saldos, reducido: perfil.reducido };
  const prox = perfil.digito != null ? cronograma.proximos(perfil.digito, hoy, 2).proximos : [];
  const atrasos = cronograma.atrasados(perfil.digito, hoy, perfil.desde, perfil.estados);
  // Lo que toca ahora: primero lo vencido; si no hay nada vencido, el próximo vencimiento
  const toca = atrasos[0] || prox[0] || null;
  const mesToca = toca ? toca.clave : mesAnterior(claveMes(hoy));
  const pagado = !!perfil.estados[mesToca], este = nombreMes(mesToca);

  let frase; // { tono, titulo, texto }
  if (perfil.digito == null) frase = { tono: 'aviso', titulo: 'Escribe tu RUC', texto: 'Así te digo hasta cuándo pagar.' };
  else if (!toca) frase = { tono: 'aviso', titulo: 'Falta el cronograma nuevo', texto: 'Ya pasó la última fecha que tengo cargada. Mira la tuya en SUNAT.' };
  else if (toca === atrasos[0]) frase = { tono: 'peligro', titulo: mayuscula(este) + ' venció ' + hace(toca.dias), texto: 'Declara cuanto antes: el interés corre por día.' + (atrasos.length > 1 ? ' Tienes ' + atrasos.length + ' meses pendientes.' : '') };
  else if (pagado) frase = { tono: 'ok', titulo: 'Estás al día', texto: mayuscula(este) + ' ya está declarado y pagado.' + (prox[1] ? ' Lo que sigue: ' + nombreMes(prox[1].clave) + ', hasta el ' + fechaSinAnio(prox[1].fecha) + '.' : '') };
  else if (toca.dias <= 1) frase = { tono: 'peligro', titulo: (toca.dias ? 'Mañana' : 'Hoy') + ' vence tu declaración', texto: 'Te toca ' + este + ': declara y paga hasta el ' + fechaSinAnio(toca.fecha) + '.' };
  else frase = { tono: 'marca', titulo: mayuscula(este) + ': paga hasta el ' + fechaSinAnio(toca.fecha), texto: cuando(toca.dias) + '.' };

  return { hoy, negocio, tasa: reg === 'NRUS' ? null : motor.tasaIgv(perfil.reducido, hoy), nombre: Contable.NOMBRE_REG[reg], prox, atrasos, toca, mesToca, pagado, frase };
}
