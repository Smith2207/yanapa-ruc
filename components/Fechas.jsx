'use client';
// 3. Fechas: cronograma oficial de SUNAT según el último dígito del RUC (RF-05).
import { AnimatePresence, motion } from 'motion/react';
import { PAPEL, RELATOS, Y, cronograma, crono, motor, reglas } from '@/lib/datos';
import { MESES_CORTOS, ahoraUTC, cuando, descargar, fechaCorta, fechaLarga, fechaSinAnio, hace, hoyISO, mayuscula, nombreMes, partes } from '@/lib/util';
import { Alerta, Boton, Digitos, Enlace, Escuchar, Fuentes, Lista, Tarjeta, cx, resorte, useApp } from './ui';
import { Hero, Pantalla } from './Pantalla';
import Acordeon from './Acordeon';
import Avisos from './Avisos';
import { Impreso } from './Impreso';
import { Printer, TriangleAlert } from 'lucide-react';

export default function Fechas() {
  const { perfil, aviso, ir } = useApp();
  const digito = perfil.digito;
  const conSire = !perfil.resultado || perfil.resultado.regimen !== 'NRUS';
  const r = digito != null ? cronograma.proximos(digito, hoyISO(), 12) : null;
  const atraso = perfil.activo ? cronograma.atrasados(digito, hoyISO(), perfil.desde, perfil.estados)[0] : null;

  const evento = (f) => ({
    uid: 'ruc' + digito + '-' + f.periodo, fecha: f.fecha, titulo: 'Vence tu declaración y pago mensual (SUNAT)',
    descripcion: 'Período tributario ' + f.periodo + '. RUC terminado en ' + digito + (conSire ? '. Antes confirma tus registros en el SIRE, hasta el ' + fechaLarga(cronograma.fechaRegistros(digito, f.clave)) : '') + '. Fuente: ' + crono.fuente + '. Es una orientación; confirma en SUNAT.'
  });
  const ics = (nombre, lista) => { descargar(nombre, Y.crearICS(lista.map(evento), ahoraUTC()), 'text/calendar;charset=utf-8'); aviso('Archivo de calendario descargado'); };

  // Lo que ya marcaste como pagado en Mi contador no vuelve a salir como pendiente
  const p = r && !r.sinDatos ? r.proximos.find((f) => !perfil.estados[f.clave]) || r.proximos[0] : null;
  const sire = p && conSire ? motor.plazoSire(p.clave, cronograma.fechaRegistros(digito, p.clave), hoyISO()) : null;
  const pp = p && partes(p.fecha);
  const fuentes = [{ texto: crono.fuente, url: crono.url }, conSire ? reglas.fuentes.sire_plazo : null, sire && sire.fuente];
  const elegirDigito = <Digitos valor={digito} onElegir={(d) => perfil.actualizar({ digito: d })} />;

  return (
    <Pantalla hero={<Hero compacto titulo="¿Cuándo declaro y pago?" texto="Solo el último número de tu RUC." animacion="fechas" />}>
      <Lista className="grid gap-5">
        {/* Primero la respuesta; el número ya elegido se guarda abajo, por si quieres cambiarlo */}
        {!r ? <Tarjeta titulo="Mi RUC termina en">{elegirDigito}</Tarjeta> : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={digito} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="grid grid-cols-1 gap-3">
              {atraso && <Enlace Icono={TriangleAlert} titulo={mayuscula(nombreMes(atraso.clave)) + ' venció ' + hace(atraso.dias)} detalle="Declara cuanto antes" onClick={() => ir('declarar')} />}
              {r.sinDatos ? (
                <Tarjeta>
                  <Alerta>Ya pasó la última fecha del cronograma 2026 ({fechaCorta(r.ultimaFecha)}). El cronograma del año siguiente aún no está cargado.</Alerta>
                  <p>Míralo en <a href={crono.url} target="_blank" rel="noopener noreferrer">el sitio de SUNAT</a>.</p>
                </Tarjeta>
              ) : (
                <Tarjeta titulo="Tu próxima fecha" extra={<Escuchar texto={() => RELATOS.fecha({ dias: p.dias, fecha: fechaSinAnio(p.fecha), mes: nombreMes(p.clave), sire: sire && sire.texto })} />}>
                  <div className="flex items-center gap-5">
                    <motion.div initial={{ rotateX: -80, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ ...resorte, delay: 0.1 }}
                      className="hero-fondo grid min-w-24 place-items-center rounded-3xl px-4 py-3 text-white" aria-hidden="true">
                      <span className="font-display text-5xl font-extrabold leading-none">{pp[2]}</span>
                      <span className="text-sm font-bold">{MESES_CORTOS[pp[1] - 1]} {pp[0]}</span>
                    </motion.div>
                    <div className="grid gap-0.5">
                      <p className={cx('font-display text-2xl font-extrabold', p.dias <= 3 && 'text-danger')}>{cuando(p.dias)}</p>
                      <p>{fechaLarga(p.fecha)}</p>
                      <p className="text-sm text-ink-2">Declaras lo de {nombreMes(p.clave)}</p>
                    </div>
                  </div>
                  {sire && <p className="rounded-2xl bg-surface-2 px-4 py-3">Antes, confirma tus ventas y compras en el <strong>SIRE</strong>: {sire.tarde ? sire.texto : <strong>{sire.texto}</strong>}.{!perfil.resultado && ' No aplica al Nuevo RUS.'}</p>}
                  {/* El aviso del calendario es un día antes: si vence hoy o mañana, ya no sirve */}
                  {p.dias > 1 ? (
                    <div className="grid gap-1">
                      <Boton onClick={() => ics('yanapa-vencimiento-' + p.fecha + '.ics', [p])}>Agregar a mi calendario</Boton>
                      <p className="text-center text-sm text-ink-2">Te avisa un día antes.</p>
                    </div>
                  ) : <Boton onClick={() => ir('declarar')}>Preparar mi declaración</Boton>}
                </Tarjeta>
              )}
              <Avisos nrus={!conSire} />
              <Acordeon titulo="Todas mis fechas" detalle={r.sinDatos ? null : 'Quedan ' + r.todas.filter((f) => !f.pasada).length + ' del cronograma 2026'}>
                {r.todas.map((f) => (
                  <div key={f.fecha} className={cx('flex items-baseline justify-between gap-3 border-t border-line pt-2 first:border-0', f.pasada && 'text-ink-2 line-through decoration-line', p && f.fecha === p.fecha && 'font-extrabold text-brand')}>
                    <span>{fechaLarga(f.fecha)}</span><span className="text-sm">{perfil.estados[f.clave] ? 'Pagado' : f.periodo}</span>
                  </div>
                ))}
                {p && (
                  <div className="grid gap-1 sm:grid-cols-2 sm:gap-3">
                    <Boton variante="secundario" onClick={() => ics('yanapa-vencimientos-ruc-' + digito + '.ics', r.proximos)}>Llevarlas a mi calendario</Boton>
                    <Boton variante="fantasma" onClick={() => window.print()}><Printer className="size-4" aria-hidden="true" />Imprimirlas</Boton>
                  </div>
                )}
                <p className="text-sm text-ink-2">Los buenos contribuyentes y las entidades del sector público tienen otras fechas.</p>
              </Acordeon>
              {!perfil.empresa.ruc && <Acordeon titulo={'Mi RUC termina en ' + digito} detalle="Cambiar el número">{elegirDigito}</Acordeon>}
              <Fuentes lista={fuentes} />
              {p && <Impreso hoja={PAPEL.fechas({ digito, fuentes, lista: r.proximos.map((f) => ({ ...f, registros: conSire ? cronograma.fechaRegistros(digito, f.clave) : null })) })} />}
            </motion.div>
          </AnimatePresence>
        )}
      </Lista>
    </Pantalla>
  );
}
