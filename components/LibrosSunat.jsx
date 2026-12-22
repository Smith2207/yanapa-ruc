'use client';
// Los libros que pide SUNAT, armados con lo anotado: qué libros te tocan, el registro de ventas,
// el de compras y el libro diario. Cada uno se descarga en Excel para el contador.
import { Download } from 'lucide-react';
import { motor, reglas } from '@/lib/datos';
import { claveMes, mayuscula, nombreMes, nombrePeriodo } from '@/lib/util';
import Libros from '@/lib/libros';
import { useNegocio } from '@/lib/negocio';
import { Boton, Fuente, Lista, Tarjeta, cx, useApp } from './ui';
import { bajarExcel, exacto } from './Cuaderno';

const COLUMNAS = [['fecha', 'Fecha'], ['comprobante', 'Comprobante'], ['numero', 'Número'], ['doc', 'RUC o DNI'], ['quien', 'Nombre o detalle'], ['base', 'Base (S/)'], ['igv', 'IGV (S/)'], ['total', 'Total (S/)']];

function Registro({ titulo, filas, nota, mes, archivo }) {
  const { aviso } = useApp();
  const t = Libros.sumar(filas);
  return (
    <Tarjeta titulo={titulo}>
      {filas.length ? (
        <>
          <div className="-mx-1 max-h-96 overflow-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{titulo}</caption>
              <thead className="sticky top-0 bg-surface text-left text-ink-2"><tr>{['Fecha', 'Comprobante', 'Detalle', 'Base', 'IGV', 'Total'].map((c, i) => <th key={c} scope="col" className={cx('px-2 py-2', i > 2 && 'text-right', i === 3 || i === 4 ? 'max-md:hidden' : '')}>{c}</th>)}</tr></thead>
              <tbody>
                {filas.map((f, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="px-2 py-2 whitespace-nowrap">{f.fecha ? f.fecha.slice(8) + ' ' + nombreMes(f.fecha.slice(0, 7)).slice(0, 3) : '–'}</td>
                    <td className="px-2 py-2">{f.comprobante}{f.numero && <span className="block text-ink-2">{f.numero}</span>}</td>
                    <td className="max-w-40 truncate px-2 py-2">{f.quien}</td>
                    <td className="px-2 py-2 text-right whitespace-nowrap max-md:hidden">{exacto(f.base)}</td>
                    <td className="px-2 py-2 text-right whitespace-nowrap max-md:hidden">{exacto(f.igv)}</td>
                    <td className="px-2 py-2 text-right font-bold whitespace-nowrap">{exacto(f.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t-2 border-ink font-bold"><td className="px-2 py-2" colSpan={3}>Total del mes</td><td className="px-2 py-2 text-right whitespace-nowrap max-md:hidden">{exacto(t.base)}</td><td className="px-2 py-2 text-right whitespace-nowrap max-md:hidden">{exacto(t.igv)}</td><td className="px-2 py-2 text-right whitespace-nowrap">{exacto(t.total)}</td></tr></tfoot>
            </table>
          </div>
          <p className="text-sm text-ink-2"><span className="md:hidden">En el celular ves el total; la base y el IGV van en el archivo. </span>{nota}</p>
          <Boton variante="suave" chico ancho={false} className="min-h-11 justify-self-start" onClick={() => { bajarExcel(archivo + '-' + mes, COLUMNAS, filas); aviso('Archivo descargado'); }}><Download className="size-4" aria-hidden="true" />Descargar en Excel</Boton>
        </>
      ) : <p className="text-ink-2">Nada anotado en {nombreMes(mes)}.</p>}
    </Tarjeta>
  );
}

export default function LibrosSunat({ mes }) {
  const { perfil, aviso } = useApp();
  const { negocio, hoy } = useNegocio();
  const nrus = negocio.reg === 'NRUS';
  const tasa = { venta: motor.tasaIgv(negocio.reducido, mes), compra: motor.constantes.igv };
  const entradas = perfil.cuentas[mes] || [];
  const ventas = Libros.registro(entradas, 'venta', negocio.reg, tasa, perfil.docs[mes] || []);
  const compras = Libros.registro(entradas, 'compra', negocio.reg, tasa, null);
  const diario = Libros.diario(entradas, negocio.reg, tasa);
  const anio = motor.acumulado(negocio, claveMes(hoy).slice(0, 4));
  const { libros, tramo } = Libros.obligatorios(reglas.libros_obligatorios, negocio.reg, anio.ventas || 0, motor.constantes.uit);
  return (
    <Lista className="grid items-start gap-5">
      <Tarjeta titulo="Qué libros te tocan">
        {libros.length ? (
          <>
            <ul className="grid list-disc gap-1 pl-5 marker:text-brand">{libros.map((l) => <li key={l}>{l}</li>)}</ul>
            <p className="text-sm text-ink-2">
              {nrus ? '' : negocio.reg === 'RER' ? 'En el RER son esos dos, sin importar cuánto vendas.'
                : 'Por tus ingresos del año' + (tramo ? ', menos de ' + tramo + ' UIT (' + exacto(tramo * motor.constantes.uit) + ')' : '') + '. Se llevan en el sistema de SUNAT (SIRE o PLE); aquí los armas y los descargas.'}
            </p>
          </>
        ) : <p>En el Nuevo RUS no llevas libros contables. Igual guarda tus comprobantes: aquí tienes tus ventas y compras ordenadas.</p>}
        <Fuente fuente={reglas.fuentes[reglas.libros_obligatorios.fuente]} />
      </Tarjeta>
      <Registro titulo={'Registro de Ventas · ' + mayuscula(nombrePeriodo(mes))} filas={ventas} mes={mes} archivo="yanapa-registro-ventas"
        nota={nrus ? 'En el Nuevo RUS no se separa el IGV: va el total.' : 'Las ventas van sin IGV en la base. Los números salen de las boletas y facturas que hiciste aquí.'} />
      <Registro titulo={'Registro de Compras · ' + mayuscula(nombrePeriodo(mes))} filas={compras} mes={mes} archivo="yanapa-registro-compras"
        nota="Para el SIRE, cada compra necesita el número y el RUC de quien te vendió. Los escribes al anotarla, en «Datos para tus libros»." />
      <Tarjeta titulo={'Libro Diario · ' + mayuscula(nombrePeriodo(mes))}>
        {diario.length ? (
          <>
            <div className="max-h-96 overflow-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Libro diario de {nombrePeriodo(mes)}</caption>
                <thead className="sticky top-0 bg-surface text-left text-ink-2"><tr><th scope="col" className="px-2 py-2">Cuenta</th><th scope="col" className="px-2 py-2 text-right">Debe</th><th scope="col" className="px-2 py-2 text-right">Haber</th></tr></thead>
                {diario.slice(0, 60).map((a, i) => (
                  <tbody key={i} className="border-t border-line">
                    <tr><th scope="rowgroup" colSpan={3} className="px-2 pt-2 text-left">{a.glosa}</th></tr>
                    {a.lineas.map((l, j) => <tr key={j} className="text-ink-2"><td className={'px-2 py-0.5' + (l.haber ? ' pl-5' : '')}>{l.cuenta} {l.nombre}</td><td className="px-2 text-right whitespace-nowrap">{l.debe ? exacto(l.debe) : ''}</td><td className="px-2 text-right whitespace-nowrap">{l.haber ? exacto(l.haber) : ''}</td></tr>)}
                  </tbody>
                ))}
              </table>
            </div>
            {diario.length > 60 && <p className="text-sm text-ink-2">Aquí van los primeros 60. En el archivo están todos.</p>}
            <p className="text-sm text-ink-2">Cuentas de dos cifras del Plan Contable General Empresarial. Es un borrador: lo revisa tu contador.</p>
            <Boton variante="suave" chico ancho={false} className="min-h-11 justify-self-start" onClick={() => { bajarExcel('yanapa-libro-diario-' + mes, [['n', 'Asiento'], ['fecha', 'Fecha'], ['glosa', 'Detalle'], ['cuenta', 'Cuenta'], ['nombre', 'Nombre'], ['debe', 'Debe (S/)'], ['haber', 'Haber (S/)']], diario.flatMap((a, i) => a.lineas.map((l) => ({ n: i + 1, fecha: a.fecha, glosa: a.glosa, ...l })))); aviso('Archivo descargado'); }}><Download className="size-4" aria-hidden="true" />Descargar en Excel</Boton>
          </>
        ) : <p className="text-ink-2">Nada anotado en {nombreMes(mes)}.</p>}
      </Tarjeta>
    </Lista>
  );
}
