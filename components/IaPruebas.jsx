'use client';
// Corre en el navegador las mismas pruebas de la terminal y cuenta los resultados tal como salen.
import { useState } from 'react';
import { Check, Play, X } from 'lucide-react';
import { casos, pruebas } from '@/lib/datosIA';
import { miles } from '@/lib/util';
import { Boton, cx } from './ui';
import Acordeon from './Acordeon';
import { Encabezado } from './Inteligencia';

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const control = casos.nuevas.find((g) => g.id === 'control');

export default function IaPruebas() {
  const [estado, setEstado] = useState('listo'); // listo | corriendo | hecho
  const [res, setRes] = useState({ grupos: [], barrido: null, control: null, ms: 0 });

  const correr = async () => {
    setEstado('corriendo');
    const salida = { grupos: [], barrido: null, control: null, ms: 0 };
    setRes({ ...salida });
    for (const g of pruebas.grupos) {
      await espera(220); // deja pintar cada grupo
      const t = performance.now();
      const items = g.correr();
      salida.ms += performance.now() - t;
      salida.grupos = [...salida.grupos, { ...g, items }];
      setRes({ ...salida });
    }
    await espera(220);
    const t = performance.now();
    salida.control = pruebas.medir(control);
    salida.barrido = pruebas.barrido();
    salida.ms += performance.now() - t;
    setRes({ ...salida });
    setEstado('hecho');
  };

  const todos = res.grupos.flatMap((g) => g.items);
  const bien = todos.filter((x) => x.ok).length;
  const { barrido: b, control: c } = res;
  return (
    <section id="pruebas" aria-labelledby="t-pruebas" className="grid scroll-mt-28 gap-8">
      <div id="t-pruebas"><Encabezado titulo="Pruebas con respuesta conocida">Los casos de la propuesta se escribieron con su respuesta antes de programar. Corren aquí, en tu dispositivo, con el mismo motor de la app.</Encabezado></div>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <div className="grid gap-5">
          <Boton onClick={correr} disabled={estado === 'corriendo'}><Play className="size-5" aria-hidden="true" />{estado === 'corriendo' ? 'Corriendo…' : estado === 'hecho' ? 'Correr otra vez' : 'Correr las pruebas'}</Boton>
          <div role="status" className="grid gap-5">
            {estado === 'hecho' && (
              <>
                <p className={cx('font-display text-3xl font-extrabold leading-tight', bien === todos.length ? 'text-ok' : 'text-danger')}>{bien} de {todos.length} en verde</p>
                <dl className="grid">
                  <Dato titulo={'Negocios inventados que dan lo mismo que el cuadro de SUNAT'} valor={miles(b.iguales) + ' de ' + miles(b.total)} />
                  <Dato titulo="Preguntas que hizo en promedio, de 6 posibles" valor={miles(Math.round(b.promedio * 10) / 10)} />
                  <Dato titulo="Preguntas nuevas bien respondidas" valor={c.bien + ' de ' + c.total} />
                  <Dato titulo="Preguntas nuevas con una respuesta equivocada" valor={c.mal} />
                  <Dato titulo="Preguntas nuevas en las que dijo «no sé»" valor={c.nose} />
                  <Dato titulo="Tiempo total en este dispositivo" valor={miles(Math.round(res.ms / 10) / 100) + ' s'} />
                </dl>
              </>
            )}
          </div>
        </div>
        <div className="grid gap-3">
          {pruebas.grupos.map((g) => {
            const hecho = res.grupos.find((x) => x.id === g.id);
            const ok = hecho ? hecho.items.filter((x) => x.ok).length : 0;
            if (!hecho) return <div key={g.id} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-line px-5 py-3 text-ink-2"><span className="font-bold">{g.titulo}</span><span className="text-sm">{estado === 'corriendo' ? 'En espera' : 'Sin correr'}</span></div>;
            return (
              <Acordeon key={g.id} titulo={<span className="flex flex-wrap items-baseline gap-x-3"><span>{g.titulo}</span><span className={ok === hecho.items.length ? 'text-ok' : 'text-danger'}>{ok} de {hecho.items.length}</span></span>}>
                <ul className="grid gap-2">
                  {hecho.items.map((x) => (
                    <li key={x.titulo} className="flex items-start gap-2.5">
                      {x.ok ? <Check className="mt-1 size-4 shrink-0 text-ok" strokeWidth={3} aria-label="Correcta" /> : <X className="mt-1 size-4 shrink-0 text-danger" strokeWidth={3} aria-label="Falló" />}
                      <span><span>{x.titulo}</span> <span className="block text-sm text-ink-2">{x.detalle}</span></span>
                    </li>
                  ))}
                </ul>
              </Acordeon>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Dato({ titulo, valor }) {
  return <div className="flex items-baseline justify-between gap-6 border-b border-line py-2.5"><dt className="text-ink-2">{titulo}</dt><dd className="whitespace-nowrap font-bold">{valor}</dd></div>;
}
