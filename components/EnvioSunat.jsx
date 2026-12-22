'use client';
/* La declaración que se presenta sola, en prueba. Revisa de verdad si todo está listo y muestra los pasos,
 * pero NO se conecta con SUNAT ni marca el mes como declarado.
 * Cuando haya conexión, irá con un usuario secundario que la persona crea y puede quitar, nunca con su Clave SOL principal. */
import { useEffect, useState } from 'react';
import { Check, LoaderCircle, Send, X } from 'lucide-react';
import { claveMes, mayuscula, nombreMes, soles } from '@/lib/util';
import Ventas from '@/lib/ventas';
import { Alerta, Boton, useApp } from './ui';
import Acordeon from './Acordeon';
import { marca } from '@/lib/marca';

export default function EnvioSunat({ negocio, mes, periodo, hoy }) {
  const { perfil, ir } = useApp();
  const [va, setVa] = useState(-1); // qué paso corre; -1: sin empezar
  const b = mes && mes.borrador, de = nombreMes(periodo), listo = !!b && !b.excedido;
  const sinClase = (perfil.cuentas[periodo] || []).filter((e) => e.tipo === 'compra' && !e.gasto).length;
  const revisa = [
    ['Tu RUC está completo', Ventas.rucValido(perfil.empresa.ruc), 'cuenta', 'Escribirlo'],
    [mayuscula(de) + ' ya terminó', periodo < claveMes(hoy)],
    ['Tus ventas están anotadas', listo, 'ventas', 'Anotar'],
    ['Tus compras dicen en qué fueron', !sinClase, 'compras', 'Completar']
  ];
  const ok = revisa.every((x) => x[1]);
  const pasos = negocio.reg === 'NRUS' ? ['Calcular tu cuota', 'Pagar ' + (listo ? soles(b.total) : 'la cuota')] : ['Confirmar tus ventas', 'Confirmar tus compras', 'Presentar el Formulario 621' + (listo ? ' por ' + soles(b.total) : '')];
  useEffect(() => setVa(-1), [periodo]);
  useEffect(() => { if (va < 0 || va >= pasos.length) return undefined; const t = setTimeout(() => setVa((n) => n + 1), 900); return () => clearTimeout(t); }, [va, pasos.length]);
  return (
    <Acordeon Icono={Send} titulo="Que se presente sola" detalle="En prueba">
      <p>{marca.nombre} revisa {de} y muestra cómo lo presentaría por ti.</p>
      <ul className="grid gap-2">
        {revisa.map(([t, bien, vista, accion]) => (
          <li key={t} className="flex flex-wrap items-center gap-2">{bien ? <Check className="size-5 text-ok" aria-label="Listo" /> : <X className="size-5 text-danger" aria-label="Falta" />}<span>{t}</span>{!bien && vista && <button type="button" onClick={() => ir(vista)} className="min-h-9 cursor-pointer font-bold text-brand underline underline-offset-4">{accion}</button>}</li>
        ))}
      </ul>
      {va >= 0 && (
        <ol className="grid gap-2 rounded-2xl bg-surface-2 p-4" aria-live="polite">
          {pasos.map((t, i) => <li key={t} className="flex items-center gap-2">{i < va ? <Check className="size-5 text-ok" aria-hidden="true" /> : i === va ? <LoaderCircle className="size-5 animate-spin text-brand" aria-hidden="true" /> : <span className="size-5 rounded-full border-2 border-line" aria-hidden="true" />}{t}</li>)}
        </ol>
      )}
      {va >= pasos.length ? <Alerta tono="aviso">La prueba salió bien, pero no se envió nada a SUNAT. {mayuscula(de)} lo presentas tú, con los pasos de esta pantalla.</Alerta> : <Boton variante="secundario" disabled={!ok || va >= 0} onClick={() => setVa(0)}>{va >= 0 ? 'Probando…' : 'Probar'}</Boton>}
      <p className="text-sm text-ink-2">No escribas tu Clave SOL en ningún lado. Cuando esto sea de verdad, crearás en SUNAT un usuario aparte, con permiso solo para declarar.</p>
    </Acordeon>
  );
}
