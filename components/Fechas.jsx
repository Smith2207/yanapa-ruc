'use client';
// 3. Fechas: cronograma oficial de SUNAT según el último dígito del RUC (RF-05).
import { AnimatePresence, motion } from 'motion/react';
import { Y, cronograma, crono, reglas } from '@/lib/datos';
import { MESES_CORTOS, ahoraUTC, cuando, descargar, fechaCorta, fechaLarga, hoyISO, partes } from '@/lib/util';
import { Alerta, Boton, Escuchar, Fuente, Lista, Tarjeta, cx, resorte, useApp } from './ui';
import { Hero, Pantalla } from './Pantalla';
import Acordeon from './Acordeon';

export default function Fechas() {
  const { perfil, aviso } = useApp();
  const digito = perfil.digito;
  const conSire = !perfil.resultado || perfil.resultado.regimen !== 'NRUS';
  const elegir = (d) => perfil.actualizar({ digito: d });
  const r = digito != null ? cronograma.proximos(digito, hoyISO(), 3) : null;

  const evento = (f) => ({
    uid: 'ruc' + digito + '-' + f.periodo, fecha: f.fecha, titulo: 'Vence tu declaración y pago mensual (SUNAT)',
    descripcion: 'Período tributario ' + f.periodo + '. RUC terminado en ' + digito + (conSire ? '. Antes confirma tus registros en el SIRE, hasta el ' + fechaLarga(cronograma.fechaRegistros(digito, f.clave)) : '') + '. Fuente: ' + crono.fuente + '. Es una orientación; confirma en SUNAT.'
  });
  const ics = (nombre, lista) => { descargar(nombre, Y.crearICS(lista.map(evento), ahoraUTC()), 'text/calendar;charset=utf-8'); aviso('Archivo de calendario descargado'); };

  return (
    <Pantalla hero={<Hero compacto titulo="¿Cuándo declaro y pago?" texto="Solo el último número de tu RUC." animacion="fechas" />}>
      <Lista className="grid gap-5">
        <Tarjeta titulo="Mi RUC termina en">
          <div role="group" aria-label="Último dígito de tu RUC" className="grid grid-cols-5 gap-2 sm:grid-cols-10">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
              <motion.button key={d} type="button" whileTap={{ scale: 0.92 }} onClick={() => elegir(d)} aria-pressed={digito === d} aria-label={'Termina en ' + d}
                className={cx('relative min-h-14 rounded-2xl border-2 text-xl font-extrabold cursor-pointer', digito === d ? 'border-brand text-brand-ink' : 'border-line bg-surface hover:border-brand/50')}>
                {digito === d && <motion.span layoutId="digito-fechas" transition={resorte} className="absolute inset-0 rounded-[14px] bg-brand" />}
                <span className="relative">{d}</span>
              </motion.button>
            ))}
          </div>
        </Tarjeta>

        <AnimatePresence mode="wait">
          {r && (
            <motion.div key={digito} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="grid gap-5">
              {r.sinDatos ? (
                <Tarjeta>
                  <Alerta>Ya pasó la última fecha del cronograma 2026 ({fechaCorta(r.ultimaFecha)}). El cronograma del año siguiente aún no está cargado.</Alerta>
                  <p>Míralo en <a href={crono.url} target="_blank" rel="noopener noreferrer">el sitio de SUNAT</a>.</p>
                </Tarjeta>
              ) : (
                <Tarjeta titulo="Tu próxima fecha">
                  {(() => {
                    const p = r.proximos[0], pp = partes(p.fecha);
                    return (
                      <>
                        <div className="flex items-center gap-5">
                          <motion.div initial={{ rotateX: -80, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ ...resorte, delay: 0.1 }}
                            className="hero-fondo grid min-w-24 place-items-center rounded-3xl px-4 py-3 text-white" aria-hidden="true">
                            <span className="font-display text-5xl font-extrabold leading-none">{pp[2]}</span>
                            <span className="text-sm font-bold">{MESES_CORTOS[pp[1] - 1]} {pp[0]}</span>
                          </motion.div>
                          <div className="grid gap-0.5">
                            <p className={cx('font-display text-2xl font-extrabold', p.dias <= 3 && 'text-danger')}>{cuando(p.dias)}</p>
                            <p>{fechaLarga(p.fecha)}</p>
                            <p className="text-sm text-ink-2">Período tributario {p.periodo}</p>
                          </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                          <Boton onClick={() => ics('yanapa-vencimiento-' + p.fecha + '.ics', [p])}>Agregar a mi calendario (aviso 1 día antes)</Boton>
                          <Escuchar chico={false} texto={cuando(p.dias) + ': ' + fechaLarga(p.fecha) + '. Período tributario ' + p.periodo + '.'} />
                        </div>
                        {conSire && (
                          <p className="rounded-2xl bg-surface-2 p-4">Antes, confirma tus ventas y compras en el <strong>SIRE</strong> hasta el <strong>{fechaLarga(cronograma.fechaRegistros(digito, p.clave))}</strong>.{!perfil.resultado && ' No aplica al Nuevo RUS.'}</p>
                        )}
                        {r.proximos.slice(1).map((f) => (
                          <div key={f.fecha} className="flex items-baseline justify-between gap-3 border-t border-line pt-3">
                            <span className="font-bold">{fechaLarga(f.fecha)}</span>
                            <span className="text-sm text-ink-2">{f.periodo} · {cuando(f.dias).toLowerCase()}</span>
                          </div>
                        ))}
                      </>
                    );
                  })()}
                </Tarjeta>
              )}
              <Acordeon titulo="Ver todo el año">
                {(() => {
                  let siguiente = true;
                  return r.todas.map((f) => {
                    const es = !f.pasada && siguiente;
                    if (!f.pasada) siguiente = false;
                    return (
                      <div key={f.fecha} className={cx('flex items-baseline justify-between gap-3 border-t border-line pt-2 first:border-0', f.pasada && 'text-ink-2 line-through decoration-line', es && 'font-extrabold text-brand')}>
                        <span>{fechaLarga(f.fecha)}</span><span className="text-sm">{f.periodo}</span>
                      </div>
                    );
                  });
                })()}
                <Boton variante="secundario" onClick={() => { const f = r.todas.filter((x) => !x.pasada); if (f.length) ics('yanapa-vencimientos-ruc-' + digito + '.ics', f); }}>Descargar las fechas que faltan (.ics)</Boton>
              </Acordeon>
              <Fuente fuente={{ texto: crono.fuente, url: crono.url }} />
              {conSire && <Fuente fuente={reglas.fuentes.sire_plazo} />}
              <p className="text-sm text-ink-2">Los buenos contribuyentes y las entidades del sector público tienen otras fechas.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </Lista>
    </Pantalla>
  );
}
