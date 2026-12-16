'use client';
// Borrador de la renta anual (RMT y Régimen General). Parte de los meses anotados; los gastos los completa la persona.
import { useEffect, useState } from 'react';
import { Landmark } from 'lucide-react';
import { PAPEL, motor, reglas } from '@/lib/datos';
import { copiar, numero, soles } from '@/lib/util';
import { useMemoria } from '@/lib/memoria';
import { Alerta, Boton, Campo, Fuentes, cx, useApp } from './ui';
import Acordeon from './Acordeon';
import { Impreso } from './Impreso';

const ANIO = reglas.uit_anio;

export default function Anual({ negocio }) {
  const { perfil, aviso } = useApp();
  const [txt, setTxt] = useMemoria('contador:anual', {}); // lo que la persona cambió; no se guarda
  const [imprimiendo, setImprimiendo] = useState(false);
  useEffect(() => {
    if (!imprimiendo) return undefined;
    const fin = () => setImprimiendo(false);
    addEventListener('afterprint', fin);
    window.print();
    return () => removeEventListener('afterprint', fin);
  }, [imprimiendo]);
  if (negocio.reg !== 'RMT' && negocio.reg !== 'RG') return null; // el Nuevo RUS y el RER no la presentan

  const base = motor.baseAnual(negocio, ANIO, perfil.estados);
  const ver = (k, n) => txt[k] ?? (base.meses ? String(n) : '');
  const v = { ingresos: ver('ingresos', base.ingresos), gastos: txt.gastos ?? '', adelantos: ver('adelantos', base.adelantos) };
  const cuenta = motor.anual(negocio.reg, ANIO, { ingresos: numero(v.ingresos), gastos: numero(v.gastos), adelantos: numero(v.adelantos) });
  const campo = (k, etiqueta) => (
    <Campo enFila id={'an-' + k} etiqueta={etiqueta} prefijo="S/" inputMode="decimal" placeholder="0" value={v[k]}
      error={v[k].trim() && numero(v[k]) === null ? 'Escribe solo el monto.' : null} onChange={(e) => setTxt({ ...txt, [k]: e.target.value })} />
  );
  const fuentes = [negocio.reg === 'RG' ? reglas.fuentes.rg : reglas.fuentes.rmt, reglas.fuentes.renta_anual];
  const hoja = cuenta && PAPEL.anual({ anio: ANIO, reg: negocio.reg, cuenta, fuentes });
  return (
    <Acordeon Icono={Landmark} titulo={'Tu renta anual ' + ANIO} detalle="Prepara el borrador">
      <p className="text-sm text-ink-2">Son montos del año, sin IGV.{base.meses > 0 && ' Los ingresos salen de lo que anotaste y los adelantos, de los meses que marcaste como pagados.'}</p>
      {base.meses > 0 && base.meses < 12 && <Alerta>Anotaste {base.meses} de 12 meses. Completa los que faltan o corrige los montos.</Alerta>}
      {campo('ingresos', 'Ingresos')}
      {campo('gastos', 'Costos y gastos')}
      {base.compras > 0 && !v.gastos.trim() && <Boton variante="suave" chico ancho={false} className="min-h-12 justify-self-start" onClick={() => setTxt({ ...txt, gastos: String(base.compras) })}>Usar mis compras: {soles(base.compras)}</Boton>}
      <p className="text-sm text-ink-2">Suma alquiler, sueldos y luz con sustento. Lo que compraste y aún no vendes no es gasto de este año.</p>
      {campo('adelantos', 'Adelantos de renta')}
      <div className="grid gap-3" aria-live="polite">
        {!cuenta ? <p className="rounded-2xl bg-surface-2 px-4 py-3 text-ink-2">Completa los tres montos y te digo cuánto sale.</p> : (
          <>
            <div className="grid divide-y divide-line rounded-2xl border border-line">
              {cuenta.filas.map((x) => <div key={x.concepto} className={cx('flex items-baseline justify-between gap-3 px-4 py-2.5', x.fuerte && 'font-extrabold')}><span>{x.concepto}</span><span className="shrink-0">{x.valor < 0 ? '-' : ''}{soles(Math.abs(x.valor))}</span></div>)}
              <div className="flex items-baseline justify-between gap-3 rounded-b-2xl bg-brand-soft px-4 py-3 text-lg font-extrabold text-brand"><span>{cuenta.aFavor > 0 ? 'Te queda a favor' : 'Pagas en la anual'}</span><span className="shrink-0">{soles(cuenta.aFavor || cuenta.porPagar)}</span></div>
            </div>
            {cuenta.general && negocio.reg === 'RMT' && <Alerta tono="peligro">Con esos ingresos pasaste el límite del RMT: se calcula como Régimen General.</Alerta>}
            <div className="grid grid-cols-2 gap-2">
              <Boton variante="suave" chico className="min-h-12" onClick={async () => aviso((await copiar(PAPEL.texto(hoja))) ? 'Borrador copiado' : 'No se pudo copiar')}>Copiar</Boton>
              <Boton variante="suave" chico className="min-h-12" onClick={() => setImprimiendo(true)}>Imprimir</Boton>
            </div>
            {imprimiendo && <Impreso hoja={hoja} aparte />}
          </>
        )}
      </div>
      <p className="text-sm text-ink-2">Es un borrador: no incluye pérdidas de años anteriores ni gastos que SUNAT no acepta. Revísalo con un contador y declara en el Formulario Virtual 710. La fecha límite la publica SUNAT; todavía no la tengo.</p>
      <Fuentes lista={fuentes} />
    </Acordeon>
  );
}
