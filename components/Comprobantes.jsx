'use client';
// Lee facturas y boletas electrónicas (XML o ZIP) y las anota en su mes. Los archivos no salen del dispositivo.
import { useRef, useState } from 'react';
import { FileText } from 'lucide-react';
import Lector from '@/lib/comprobantes';
import { motor } from '@/lib/datos';
import { hoyISO, mayuscula, nombrePeriodo, soles } from '@/lib/util';
import { Alerta, Boton, Segmentado, useApp } from './ui';
import Acordeon from './Acordeon';

const cuantos = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);

export default function Comprobantes({ nrus, onAgregar }) {
  const { perfil, aviso } = useApp();
  const entrada = useRef(null);
  const [tipo, setTipo] = useState('venta');
  const [leidos, setLeidos] = useState(null);
  const [leyendo, setLeyendo] = useState(false);

  const leer = async (e) => {
    const archivos = Array.from(e.target.files || []);
    e.target.value = '';
    if (!archivos.length) return;
    setLeyendo(true);
    setLeidos(await Lector.leerArchivos(archivos));
    setLeyendo(false);
  };
  const r = leidos && Lector.preparar(leidos, { tipo, nrus, tasa: (mes) => motor.tasaIgv(perfil.reducido, mes), igv: motor.constantes.igv, hoy: hoyISO(), cuentas: perfil.cuentas, totales: perfil.totales });
  const agregar = () => {
    r.meses.forEach((mes) => perfil.delMes('cuentas', mes, (l) => (l || []).concat(r.nuevas.filter((x) => x.mes === mes).map((x) => x.entrada))));
    aviso(cuantos(r.nuevas.length, 'comprobante agregado', 'comprobantes agregados'));
    setLeidos(null);
    onAgregar(r.meses);
  };
  return (
    <Acordeon Icono={FileText} titulo="Leer mis facturas y boletas" detalle="Electrónicas, en XML o ZIP">
      <Segmentado etiqueta="Qué son estos comprobantes" valor={tipo} onCambio={setTipo} opciones={[['venta', 'Mis ventas'], ['compra', 'Mis compras']]} />
      <input ref={entrada} type="file" multiple accept=".xml,.zip,text/xml,application/xml,application/zip" onChange={leer} className="sr-only" tabIndex={-1} aria-hidden="true" />
      <Boton variante={r ? 'fantasma' : 'secundario'} disabled={leyendo} onClick={() => entrada.current?.click()}>{leyendo ? 'Leyendo…' : r ? 'Elegir otros archivos' : 'Elegir archivos'}</Boton>
      <div className="grid gap-3" aria-live="polite">
        {r && (
          <>
            {r.nuevas.length > 0 && (
              <div className="grid divide-y divide-line rounded-2xl border border-line">
                {r.meses.map((mes) => {
                  const l = r.nuevas.filter((x) => x.mes === mes);
                  const total = l.reduce((a, x) => a + (x.entrada.resta ? -1 : 1) * x.entrada.monto, 0);
                  return <div key={mes} className="flex items-baseline justify-between gap-3 px-4 py-2.5"><span><strong>{mayuscula(nombrePeriodo(mes))}</strong><span className="block text-sm text-ink-2">{cuantos(l.length, 'comprobante', 'comprobantes')}</span></span><b className="shrink-0">{total < 0 ? '-' : ''}{soles(Math.abs(total))}</b></div>;
                })}
              </div>
            )}
            {r.reemplaza.length > 0 && <Alerta>La suma reemplaza el total que escribiste en {r.reemplaza.map(nombrePeriodo).join(', ')}.</Alerta>}
            {r.repetidos > 0 && <p className="text-sm text-ink-2">{cuantos(r.repetidos, 'ya estaba anotado', 'ya estaban anotados')}.</p>}
            {r.omitidos.length > 0 && (
              <div className="grid gap-1 rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
                <strong>{cuantos(r.omitidos.length, 'no se agrega', 'no se agregan')}. Revísalos a mano:</strong>
                <ul className="grid max-h-48 list-disc gap-1 overflow-y-auto pl-5">{r.omitidos.map((x, i) => <li key={i} className="break-words">{x.nombre}: {x.motivo}</li>)}</ul>
              </div>
            )}
            {r.nuevas.length > 0 ? <Boton onClick={agregar}>Agregar {cuantos(r.nuevas.length, tipo, tipo + 's')}</Boton> : <p className="text-ink-2">No hay nada nuevo para agregar.</p>}
          </>
        )}
      </div>
      <p className="text-sm text-ink-2">Los archivos no salen de tu dispositivo. Anotamos el número, la fecha y el total.{nrus ? '' : ' Antes de declarar, compara con el SIRE.'}</p>
    </Acordeon>
  );
}
