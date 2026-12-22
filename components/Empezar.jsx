'use client';
/* Los primeros datos del negocio, en tres pasos cortos: cómo se llama, su RUC y su régimen.
 * Con eso el sistema ya sabe cuánto y cuándo se paga. Todo se puede cambiar después en «Tu cuenta». */
import { useEffect, useState } from 'react';
import { motor } from '@/lib/datos';
import Ventas from '@/lib/ventas';
import { Boton, Campo, Digitos, Segmentado, Tarjeta, cx, useApp } from './ui';

export const RUBROS = [['bodega', 'Bodega o tienda'], ['artesania', 'Artesanía'], ['ropa', 'Ropa y tejidos'], ['comida', 'Comida u hospedaje'], ['servicios', 'Servicios'], ['transporte', 'Transporte'], ['campo', 'Campo y ganado'], ['otro', 'Otro']];
export const REGIMENES = [['NRUS', 'Nuevo RUS', 'Pagas una cuota fija. Solo das boletas.'], ['RER', 'RER', 'Pagas IGV y 1,5 % de renta. Das facturas.'], ['RMT', 'RMT', 'Pagas IGV y renta según lo que ganas. Das facturas.'], ['RG', 'Régimen General', 'Para negocios más grandes.']];

// Botones grandes para elegir uno
export function Opciones({ etiqueta, opciones, valor, onElegir, columnas = 'grid-cols-2' }) {
  return (
    <div role="group" aria-label={etiqueta} className={cx('grid gap-2', columnas)}>
      {opciones.map(([id, t, d]) => (
        <button key={id} type="button" aria-pressed={valor === id} onClick={() => onElegir(id)}
          className={cx('grid min-h-14 content-center rounded-2xl border-2 px-4 py-2 text-left font-bold leading-tight cursor-pointer transition-colors', valor === id ? 'border-brand bg-brand-soft' : 'border-line bg-surface hover:border-brand/50')}>
          {t}{d && <span className="text-sm font-semibold text-ink-2">{d}</span>}
        </button>
      ))}
    </div>
  );
}

export default function Empezar() {
  const { wizard, perfil, nube, ir, aviso, probarEjemplo } = useApp();
  // Si viene del cuestionario, su régimen ya se sabe
  const r = motor.inferir(wizard.hechos), sabido = r.estado === 'completo' ? r : null;
  const [paso, setPaso] = useState(1);
  const [nombre, setNombre] = useState('');
  const [rubro, setRubro] = useState('');
  const [vende, setVende] = useState('');
  const [canales, setCanales] = useState([]);
  const [tiene, setTiene] = useState('si'); // si | no
  const [ruc, setRuc] = useState('');
  const [digito, setDigito] = useState(perfil.digito); // quizá ya lo dijo en «Fechas»
  const [regimen, setRegimen] = useState(sabido ? (sabido.regimen === 'RER_RMT' ? '' : sabido.regimen) : '');
  const [error, setError] = useState('');
  useEffect(() => { if (perfil.activo && !perfil.demo) ir('contador'); }, []); // ya lo tiene
  const empresa = /^(17|20)/.test(ruc); // un RUC que empieza con 20 es de una empresa
  const ver = (n) => { setError(''); setPaso(n); window.scrollTo(0, 0); };

  const seguir = (e) => {
    e.preventDefault();
    if (paso === 1) return nombre.trim() ? ver(2) : setError('Escribe el nombre de tu negocio. Puede ser tu propio nombre.');
    if (paso === 2) return vende ? ver(3) : setError('Dinos qué vendes: con eso armamos tu sistema.');
    if (paso === 3) {
      if (tiene === 'si' && ruc && !Ventas.rucValido(ruc)) return setError('Ese RUC no es correcto. Revisa los 11 números.');
      if (tiene === 'si' && !ruc && digito == null) return setError('Escribe tu RUC, o al menos en qué número termina.');
      return ver(4);
    }
    if (!regimen) return setError('Elige uno. Si no sabes, te ayudo con unas preguntas.');
    const propio = sabido && (sabido.regimen === regimen || (sabido.regimen === 'RER_RMT' && (regimen === 'RER' || regimen === 'RMT')));
    perfil.activar({
      hechos: propio ? { ...wizard.hechos } : { tipo_persona: empresa ? 'juridica' : 'natural' }, regimen: propio ? null : regimen, regPago: regimen === 'RMT' ? 'RMT' : 'RER',
      digito: tiene !== 'si' ? null : ruc ? Number(ruc[10]) : digito, empresa: { ...perfil.empresa, nombre: nombre.trim(), ruc: tiene === 'si' ? ruc : '', rubro, vende, canales }
    });
    aviso('Listo, ' + nombre.trim());
    return ir('contador');
  };

  return (
    <div className="mx-auto grid max-w-xl grid-cols-1 gap-5 py-2 sm:py-8">
      <div>
        <p className="text-sm font-bold text-ink-2">Paso {paso} de 4</p>
        <h1 className="text-3xl font-extrabold leading-tight">{['¿Cómo se llama tu negocio?', '¿Qué vendes y dónde?', '¿Cuál es tu RUC?', '¿En qué régimen estás?'][paso - 1]}</h1>
      </div>
      <Tarjeta>
        <form onSubmit={seguir} noValidate className="grid gap-5">
          {paso === 1 && (
            <>
              <Campo id="em-nombre" etiqueta="Nombre del negocio" ayuda="Sale en tus boletas y facturas." maxLength={80} autoFocus value={nombre} onChange={(e) => { setNombre(e.target.value); setError(''); }} />
              <div className="grid gap-1.5"><p className="font-bold">¿A qué se dedica?</p><Opciones etiqueta="A qué se dedica" opciones={RUBROS} valor={rubro} onElegir={setRubro} /></div>
            </>
          )}
          {paso === 2 && (
            <>
              <div className="grid gap-1.5"><p className="font-bold">¿Qué vendes?</p><p className="text-sm text-ink-2">Con esto armamos tu sistema: si no vendes productos, no te mostramos stock ni kárdex.</p>
                <Opciones etiqueta="Qué vendes" opciones={[['productos', 'Productos'], ['servicios', 'Servicios'], ['ambos', 'Las dos cosas']]} valor={vende} onElegir={(v) => { setVende(v); setError(''); }} /></div>
              <div className="grid gap-1.5"><p className="font-bold">¿Dónde vendes?</p><p className="text-sm text-ink-2">Puedes marcar varias.</p>
                <div className="grid grid-cols-2 gap-2">
                  {[['local', 'En mi local'], ['mercado', 'En el mercado'], ['redes', 'Por redes'], ['domicilio', 'A domicilio']].map(([v, t]) => (
                    <button key={v} type="button" aria-pressed={canales.includes(v)} onClick={() => setCanales((l) => (l.includes(v) ? l.filter((x) => x !== v) : l.concat(v)))}
                      className={cx('min-h-12 cursor-pointer rounded-2xl px-3 font-semibold transition-colors', canales.includes(v) ? 'bg-brand text-brand-ink' : 'bg-surface-2 hover:bg-brand-soft')}>{t}</button>
                  ))}
                </div>
              </div>
            </>
          )}
          {paso === 3 && (
            <>
              <Segmentado etiqueta="¿Tienes RUC?" valor={tiene} onCambio={(v) => { setTiene(v); setError(''); }} opciones={[['si', 'Ya tengo RUC'], ['no', 'Todavía no']]} />
              {tiene === 'si' ? (
                <>
                  <Campo id="em-ruc" etiqueta="Los 11 números" inputMode="numeric" maxLength={11} value={ruc} ayuda="Para tus fechas y tus facturas. No te pedimos tu Clave SOL." onChange={(e) => { setRuc(e.target.value.replace(/\D/g, '')); setError(''); }} />
                  {!ruc && <div className="grid gap-1.5"><p className="font-bold">¿No lo tienes a la mano? Elige el último número</p><Digitos valor={digito} onElegir={(d) => { setDigito(d); setError(''); }} /></div>}
                </>
              ) : <p className="text-ink-2">No hay problema. Puedes anotar tus ventas y compras, y agregarlo cuando lo saques.</p>}
            </>
          )}
          {paso === 4 && (
            <>
              {sabido && <p className="text-ink-2">Por lo que me contaste, te toca: <strong className="text-ink">{sabido.nombre}</strong>.</p>}
              <Opciones etiqueta="Régimen" columnas="grid-cols-1" opciones={REGIMENES.filter(([id]) => !(empresa && id === 'NRUS'))} valor={regimen} onElegir={(v) => { setRegimen(v); setError(''); }} />
              <Boton variante="secundario" onClick={() => ir('regimen')}>No sé, ayúdame a saberlo</Boton>
            </>
          )}
          {error && <p className="font-bold text-danger" role="alert">{error}</p>}
          <div className={cx('grid gap-2', paso > 1 && 'grid-cols-[auto_minmax(0,1fr)]')}>
            {paso > 1 && <Boton variante="suave" ancho={false} onClick={() => ver(paso - 1)}>Atrás</Boton>}
            <Boton type="submit">{paso === 4 ? 'Empezar' : 'Continuar'}</Boton>
          </div>
        </form>
      </Tarjeta>
      {paso === 1 && !nube.cuenta && <Boton variante="fantasma" onClick={probarEjemplo}>Mirar antes un ejemplo</Boton>}
    </div>
  );
}
