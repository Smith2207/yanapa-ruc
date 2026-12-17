'use client';
// Los datos del negocio y dónde se guardan: régimen, RUC, avisos, copia de seguridad y borrar todo.
import { useRef } from 'react';
import { motion } from 'motion/react';
import { motor } from '@/lib/datos';
import { descargar, hoyISO, miles } from '@/lib/util';
import Copia from '@/lib/copia';
import { useNegocio } from '@/lib/negocio';
import { Boton, Digitos, Lista, Tarjeta, cx, resorte, useApp } from './ui';
import { Encabezado } from './Pantalla';
import Avisos from './Avisos';

export function Interruptor({ id, checked, onChange, children }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-4 rounded-2xl bg-surface-2 p-4">
      <span className="relative mt-0.5 inline-flex rounded-full has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
        <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className={cx('h-8 w-14 rounded-full transition-colors', checked ? 'bg-ok-solid' : 'bg-line')} />
        <motion.span className="absolute top-1 size-6 rounded-full bg-white shadow" initial={false} animate={{ left: checked ? 28 : 4 }} transition={resorte} />
      </span>
      <span>{children}</span>
    </label>
  );
}

// Restaurantes y hospedajes pagan otra tasa de IGV; en el Nuevo RUS no hay IGV aparte, así que no se pregunta
export function Rubro({ id }) {
  const { perfil } = useApp();
  const tasa = motor.tasaIgv(true, hoyISO());
  if (perfil.resultado.regimen === 'NRUS' || tasa === motor.constantes.igv) return null;
  return (
    <Interruptor id={id} checked={perfil.reducido} onChange={(v) => perfil.actualizar({ reducido: v })}>
      <strong className="block">Es un restaurante, hotel u hospedaje</strong>
      <span className="text-sm text-ink-2">Si es micro o pequeña empresa, este año su IGV es {miles(tasa)}&nbsp;% y no {motor.constantes.igv}&nbsp;%.</span>
    </Interruptor>
  );
}

// Abre una copia de seguridad guardada antes. El archivo se lee en el dispositivo y se revisa antes de usarlo
export function AbrirCopia({ children, ...p }) {
  const { perfil, aviso } = useApp();
  const entrada = useRef(null);
  const leer = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const r = f.size > Copia.MAX_TEXTO ? Copia.abrir('') : Copia.abrir(await f.text());
    if (!r.ok) { window.alert(r.error); return; }
    if (perfil.activo && !window.confirm('La copia reemplaza los datos de tu negocio. ¿Continuar?')) return;
    aviso(perfil.restaurar(r.datos) ? 'Copia abierta' : 'A esa copia le faltan datos');
  };
  return (
    <>
      <input ref={entrada} type="file" accept=".json,application/json" onChange={leer} className="sr-only" tabIndex={-1} aria-hidden="true" />
      <Boton {...p} onClick={() => entrada.current?.click()}>{children}</Boton>
    </>
  );
}

export default function Ajustes() {
  const { perfil, aviso, ir, setWizard, nube, cuenta } = useApp();
  const { negocio, nombre } = useNegocio();
  return (
    <div className="grid gap-5">
      <Encabezado titulo="Mi negocio" texto={'Estás en ' + nombre + '.'} volver={() => ir('contador')} />
      <Lista className="grid items-start gap-5 lg:grid-cols-2">
        <div className="grid min-w-0 gap-5">
          <Tarjeta titulo="¿En qué número termina tu RUC?">
            <Digitos valor={perfil.digito} onElegir={(d) => { perfil.actualizar({ digito: d }); aviso('Listo: termina en ' + d); }} />
          </Tarjeta>
          <Tarjeta titulo="Tu régimen">
            <p>{nombre}. Si vendes más, contratas gente o te piden factura, revísalo otra vez.</p>
            <Rubro id="aj-rubro" />
            <div className="grid gap-2 sm:grid-cols-2">
              <Boton variante="suave" chico className="min-h-12" onClick={() => { setWizard({ hechos: { ...perfil.hechos }, orden: Object.keys(perfil.hechos), dir: 1 }); ir('regimen'); }}>Ver por qué</Boton>
              <Boton variante="suave" chico className="min-h-12" onClick={() => { setWizard({ hechos: {}, orden: [], dir: 1 }); ir('regimen'); }}>Responder de nuevo</Boton>
            </div>
          </Tarjeta>
          <Avisos nrus={negocio.reg === 'NRUS'} />
        </div>
        <div className="grid min-w-0 gap-5">
          <Tarjeta titulo="Dónde se guarda">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2 p-4">
              <p className="min-w-0"><strong className="block">{nube.cuenta ? 'En tu cuenta' : 'Sin cuenta'}</strong><span className="text-sm break-all text-ink-2">{nube.cuenta ? nube.cuenta.correo : 'Si pierdes el celular, pierdes tus datos.'}</span></p>
              <Boton variante="secundario" chico ancho={false} onClick={cuenta}>{nube.cuenta ? 'Ver mi cuenta' : 'Crear cuenta'}</Boton>
            </div>
            <Interruptor id="aj-recordar" checked={perfil.recordar} onChange={(v) => { perfil.setRecordar(v); aviso(v ? 'Se guarda en este dispositivo' : 'Ya no se guarda en este dispositivo'); }}>
              <strong className="block">Guardar también en este dispositivo</strong>
              <span className="text-sm text-ink-2">{nube.cuenta ? (perfil.recordar ? 'Lo ves también sin señal.' : 'Sin señal no lo verás.') : perfil.recordar ? 'Solo está aquí.' : 'Se borra al cerrar la página.'}</span>
            </Interruptor>
          </Tarjeta>
          <Tarjeta titulo="Copia de seguridad">
            <p className="text-ink-2">Un archivo con todos tus meses. Guárdalo donde solo tú lo veas.</p>
            <div className="grid grid-cols-2 gap-2">
              <Boton variante="suave" chico className="min-h-12" onClick={() => { descargar('yanapa-copia-' + hoyISO() + '.json', Copia.crear(perfil, hoyISO()), 'application/json'); aviso('Copia descargada'); }}>Guardar copia</Boton>
              <AbrirCopia variante="suave" chico className="min-h-12">Abrir copia</AbrirCopia>
            </div>
          </Tarjeta>
          <Boton variante="fantasma" onClick={() => { if (window.confirm('¿Borrar tu negocio y todos sus montos de este dispositivo' + (nube.cuenta ? ' y de tu cuenta' : '') + '? No se puede deshacer.')) { perfil.desactivar(); aviso('Negocio borrado'); ir('contador'); } }}>Borrar mi negocio</Boton>
        </div>
      </Lista>
    </div>
  );
}
