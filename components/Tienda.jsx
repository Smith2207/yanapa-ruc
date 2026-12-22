'use client';
/* Mi tienda: el catálogo del negocio abierto a cualquiera, con su enlace gratis.
 * El enlace y el dominio los decide el servidor (app/api/tienda); aquí solo se piden. */
import { useEffect, useState } from 'react';
import { Copy, ExternalLink, Globe } from 'lucide-react';
import { pedir } from '@/lib/pedir';
import Planes from '@/lib/planes';
import { tiendas } from '@/lib/marca';
import { copiar } from '@/lib/util';
import { Alerta, Boton, Campo, Lista, Tarjeta, cx, useApp } from './ui';
import { Interruptor } from './Cuenta';
import { Encabezado } from './Pantalla';

const ESTADOS = {
  pedido: ['En cola', 'text-ink-2'], dns_pendiente: ['Falta apuntar tu dominio', 'text-warn'],
  verificado: ['Verificado', 'text-brand'], activo: ['Funcionando', 'text-ok'], fallo: ['No se pudo', 'text-danger']
};

export default function Tienda() {
  const { perfil, aviso, ir } = useApp();
  const [d, setD] = useState(null);
  const [f, setF] = useState({ slug: '', activa: false, saludo: '', whatsapp: '' });
  const [dominio, setDominio] = useState('');
  const [error, setError] = useState('');
  const cargar = () => pedir('/api/tienda', null).then((r) => {
    setD(r);
    if (r.ok) setF({ slug: r.slug || Planes.slugDe(perfil.empresa.nombre), activa: !!(r.tienda || {}).activa, saludo: (r.tienda || {}).saludo || '', whatsapp: (r.tienda || {}).whatsapp || '' });
  });
  useEffect(() => { cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const guardar = async (e) => {
    e.preventDefault();
    setError('');
    const r = await pedir('/api/tienda', { accion: 'guardar', ...f });
    if (!r.ok) { setError(r.texto); return; }
    aviso(f.activa ? 'Tu tienda está abierta' : 'Guardado');
    cargar();
  };
  const pedirDominio = async () => {
    setError('');
    const r = await pedir('/api/tienda', { accion: 'dominio', dominio });
    if (!r.ok) { setError(r.texto); return; }
    setDominio('');
    aviso('Pedido. Te avisamos cuando esté listo');
    cargar();
  };

  if (!d) return <Tarjeta><p className="text-ink-2">Cargando…</p></Tarjeta>;
  if (!d.ok && d.error === 'sesion') {
    return (
      <div className="grid gap-4">
        <Encabezado titulo="Mi tienda" texto="Tu catálogo en internet, con tu propio enlace." />
        <Tarjeta titulo="Necesitas tu cuenta">
          <p className="text-ink-2">La tienda vive en internet, así que hace falta una cuenta para que tenga su enlace. Es gratis.</p>
          <Boton onClick={() => ir('crear')}>Crear mi cuenta</Boton>
          <Boton variante="secundario" onClick={() => ir('entrar')}>Ya tengo una</Boton>
        </Tarjeta>
      </div>
    );
  }
  if (!d.ok) return <Tarjeta><Alerta tono="peligro">{d.texto}</Alerta></Tarjeta>;
  if (!d.puede) {
    return (
      <div className="grid gap-4">
        <Encabezado titulo="Mi tienda" texto="Tu catálogo en internet, con tu propio enlace." />
        <Tarjeta titulo="Viene con Impulso MYPE"><p className="text-ink-2">Tu plan de ahora no la abre todavía. Tus productos y precios se quedan donde están: cuando la actives, el catálogo sale solo.</p></Tarjeta>
      </div>
    );
  }
  const base = typeof window === 'undefined' ? '' : window.location.origin;
  const enlace = tiendas.enlace(d.slug || f.slug, base);

  return (
    <div className="grid grid-cols-1 gap-4">
      <Encabezado titulo="Mi tienda" texto="Tu catálogo en internet, con tu propio enlace. Se arma solo con tus productos." />
      <Lista className="grid items-start gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Tarjeta titulo="Tu enlace">
          <form onSubmit={guardar} className="grid gap-3.5">
            <Campo id="ti-slug" etiqueta="Nombre en el enlace" ayuda="Solo letras, números y guiones." maxLength={32} value={f.slug}
              onChange={(e) => setF((v) => ({ ...v, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))} />
            {d.slug && (
              <p className="flex flex-wrap items-center gap-2 rounded-2xl bg-surface-2 p-3 text-sm">
                <span className="min-w-0 break-all font-semibold">{enlace}</span>
                <Boton variante="suave" chico ancho={false} onClick={async () => aviso((await copiar(enlace)) ? 'Enlace copiado' : 'No se pudo copiar')}><Copy className="size-4" aria-hidden="true" />Copiar</Boton>
                <a href={enlace} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 font-bold"><ExternalLink className="size-4" aria-hidden="true" />Verla</a>
              </p>
            )}
            <Campo id="ti-saludo" etiqueta="Qué dice tu tienda" ayuda="Una línea: qué vendes o a qué hora atiendes." maxLength={200} value={f.saludo} onChange={(e) => setF((v) => ({ ...v, saludo: e.target.value }))} />
            <Campo id="ti-wsp" etiqueta="WhatsApp para pedidos" prefijo="+51" inputMode="numeric" maxLength={9} placeholder="951234567" value={f.whatsapp} onChange={(e) => setF((v) => ({ ...v, whatsapp: e.target.value.replace(/\D/g, '') }))} />
            <Interruptor id="ti-activa" checked={f.activa} onChange={(activa) => setF((v) => ({ ...v, activa }))}>
              <strong className="block">Abrir mi tienda</strong>
              <span className="text-sm text-ink-2">Cualquiera con el enlace ve tus productos y sus precios. No se ve tu stock, ni lo que te cuestan, ni tus ventas.</span>
            </Interruptor>
            {error && <p className="font-bold text-danger" role="alert">{error}</p>}
            <Boton type="submit">Guardar</Boton>
          </form>
        </Tarjeta>

        <div className="grid gap-4">
          <Tarjeta titulo="Tu propio dominio">
            {d.puedeDominio ? (
              <>
                <p className="text-ink-2">Si ya tienes uno, lo conectamos a tu tienda. Si no, puedes seguir con tu enlace gratis.</p>
                <Campo id="ti-dom" etiqueta="Tu dominio" placeholder="tunegocio.com" maxLength={60} value={dominio} onChange={(e) => setDominio(e.target.value.trim().toLowerCase())} />
                <Boton variante="secundario" disabled={!dominio} onClick={pedirDominio}><Globe className="size-5" aria-hidden="true" />Pedir que lo conecten</Boton>
              </>
            ) : <p className="text-ink-2">Conectar tu propio dominio viene con Comando Pro. Con tu plan de ahora usas el enlace gratis, que no caduca.</p>}
            {d.dominios.length > 0 && (
              <ul className="grid divide-y divide-line border-t border-line">
                {d.dominios.map((x) => (
                  <li key={x.dominio} className="grid gap-0.5 py-2.5 leading-tight">
                    <strong className="break-all">{x.dominio}</strong>
                    <span className={cx('text-sm font-bold', ESTADOS[x.estado][1])}>{ESTADOS[x.estado][0]}</span>
                    {x.detalle && <span className="text-sm text-ink-2">{x.detalle}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
          <Tarjeta titulo="Qué se ve y qué no">
            <ul className="grid list-disc gap-1.5 pl-5 marker:text-brand">
              <li>Se ve: el nombre de tu negocio, tu ciudad, tus productos y sus precios.</li>
              <li>No se ve: tu stock, lo que te cuestan, tus ventas, tus clientes ni tus impuestos.</li>
              <li>Nadie puede comprar desde ahí todavía: te escriben por WhatsApp.</li>
            </ul>
          </Tarjeta>
        </div>
      </Lista>
    </div>
  );
}
