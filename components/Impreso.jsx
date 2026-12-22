'use client';
// La hoja para papel o PDF (su contenido sale de lib/papel.js). En pantalla no se ve; al imprimir es lo único que sale.
import { createPortal } from 'react-dom';
import { fechaCorta, hoyISO } from '@/lib/util';
import { marca } from '@/lib/marca';

const Renglon = ({ par: [nombre, valor], className }) => <tr className={className}><th scope="row">{nombre}</th><td>{valor}</td></tr>;

// aparte: sale sola aunque la pantalla ya tenga otra hoja lista
export function Impreso({ hoja: h, aparte }) {
  return createPortal(
    <article className={aparte ? 'impreso aparte' : 'impreso'}>
      {h.logo && <img src={h.logo} alt="" className="logo" />}
      <p>{marca.nombre} · {fechaCorta(hoyISO())}</p>
      <h1>{h.titulo}</h1>
      {h.intro && <p>{h.intro}</p>}
      {h.bloques.map((b) => (
        <section key={b.titulo} className={b.total && 'montos'}>
          <h2>{b.titulo}</h2>
          {b.filas && <table><tbody>{b.filas.map((f) => <Renglon key={f[0]} par={f} />)}{b.total && <Renglon par={b.total} className="total" />}</tbody></table>}
          {b.puntos?.length > 0 && <ul>{b.puntos.map((x) => <li key={x}>{x}</li>)}</ul>}
          {b.pasos && <ol>{b.pasos.map((x) => <li key={x}>{x}</li>)}</ol>}
        </section>
      ))}
      {h.tabla && (
        <table>
          <thead><tr>{h.tabla.columnas.map((x) => <th key={x} scope="col">{x}</th>)}</tr></thead>
          <tbody>{h.tabla.filas.map((f, i) => <tr key={i}>{f.map((x, j) => (j ? <td key={j}>{x}</td> : <th key={j} scope="row">{x}</th>))}</tr>)}</tbody>
        </table>
      )}
      {h.fuentes.length > 0 && <section><h2>Fuentes</h2><ul>{h.fuentes.map((f) => <li key={f.url}>{f.texto}: {f.url}</li>)}</ul></section>}
      <p className="aviso"><strong>{h.aviso}</strong><br />{h.pie}</p>
    </article>, document.body);
}
