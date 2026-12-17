'use client';
/* Antes de tener un negocio guardado: qué es el servicio y los dos datos que faltan (RUC y dónde guardar).
 * Después, el negocio vive en Panel, Registro, Declarar y Ajustes.
 * Yanapa no entra a SUNAT por ti ni pide tu Clave SOL. */
import { CalendarCheck, Calculator, NotebookPen, ShieldCheck } from 'lucide-react';
import { motor } from '@/lib/datos';
import { Boton, Digitos, Lista, Tarjeta, useApp } from './ui';
import { Hero, Pantalla } from './Pantalla';
import { AbrirCopia, Interruptor, Rubro } from './Ajustes';

export default function Contador() {
  const { perfil } = useApp();
  return perfil.activo ? <Configurar /> : <Intro />;
}

function Intro() {
  const { wizard, activarContador, ir, aviso, abrir, cuenta, nube } = useApp();
  const activar = () => {
    const r = motor.inferir(wizard.hechos);
    if (r.estado === 'completo') activarContador(wizard.hechos);
    else { ir('regimen'); aviso('Primero cuéntame de tu negocio'); }
  };
  // Pocas palabras: la animación del panel ya cuenta cómo funciona
  const beneficios = [
    [Calculator, 'Cuánto pagas', 'Tu declaración sale lista'],
    [CalendarCheck, 'Hasta cuándo', 'Con tu fecha de SUNAT'],
    [NotebookPen, 'Tus ventas y compras', 'Y quién te debe'],
    [ShieldCheck, 'Tus montos, contigo', 'En tu celular o en tu cuenta']
  ];
  return (
    <Pantalla hero={<Hero titulo="Lleva las cuentas de tu negocio" texto="Anotas lo que vendes y compras. Yanapa prepara tu declaración." animacion="contador" />}>
      <Lista className="grid gap-5">
        <Tarjeta titulo="Qué tienes">
          <ul className="grid gap-2 sm:grid-cols-2">
            {beneficios.map(([Ic, t, d]) => (
              <li key={t} className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden="true"><Ic className="size-5" strokeWidth={1.75} /></span>
                <span className="grid leading-tight"><strong>{t}</strong><span className="text-sm text-ink-2">{d}</span></span>
              </li>
            ))}
          </ul>
          <Boton onClick={activar}>Empezar gratis</Boton>
          <div className="flex flex-wrap justify-between gap-2">
            <Boton variante="fantasma" chico ancho={false} onClick={() => abrir('planes')}>Ver planes</Boton>
            {!nube.cuenta && <Boton variante="fantasma" chico ancho={false} onClick={() => cuenta()}>Ya tengo una cuenta</Boton>}
            <AbrirCopia variante="fantasma" chico ancho={false}>Ya tengo una copia</AbrirCopia>
          </div>
        </Tarjeta>
      </Lista>
    </Pantalla>
  );
}

function Configurar() {
  const { perfil, ir, nube, cuenta } = useApp();
  const listo = () => { const hay = Object.keys(perfil.cuentas).length + Object.keys(perfil.totales).length; perfil.actualizar({ configurando: false }); ir(hay ? 'contador' : 'declarar'); };
  return (
    <Pantalla hero={<Hero compacto titulo="Un paso más" texto={'Tu régimen: ' + perfil.resultado.nombre + '. Ahora tu RUC, para saber tus fechas.'} />}>
      <Lista className="grid gap-5">
        <Tarjeta titulo="¿En qué número termina tu RUC?">
          <Digitos valor={perfil.digito} onElegir={(d) => perfil.actualizar({ digito: d })} />
          <Boton variante="fantasma" ancho={false} onClick={() => perfil.actualizar({ digito: null })}>{perfil.digito == null ? 'Aún no tengo RUC (lo elijo después)' : 'Quitar el número'}</Boton>
        </Tarjeta>
        <Tarjeta>
          <Rubro id="mc-rubro" />
          <Interruptor id="mc-recordar" checked={perfil.recordar} onChange={perfil.setRecordar}>
            <strong className="block">Recordar mis datos en este dispositivo</strong>
            <span className="text-sm text-ink-2">Tus respuestas, el último dígito del RUC, tus tareas y los montos que registres (ventas, compras y saldo de IGV). Nunca tus preguntas.</span>
          </Interruptor>
          {nube.cuenta === null && <p className="text-sm text-ink-2">¿Usas más de un celular? <button type="button" onClick={cuenta} className="cursor-pointer font-bold text-brand underline underline-offset-4">Crea tu cuenta</button> y lo ves en todos.</p>}
          <Boton onClick={listo}>Listo, ver mi plan del mes</Boton>
        </Tarjeta>
      </Lista>
    </Pantalla>
  );
}
