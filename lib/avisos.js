/* KALLPA · avisos por correo: qué datos se aceptan, qué día toca avisar y qué dice cada correo.
 * Sin red ni base de datos, para poder probarlo en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaAvisos = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // La marca, repetida aquí porque este módulo es UMD y también corre en el navegador:
  // no puede importar lib/marca.ts. Al hacer la pasada final del renombrado, esto se junta.
  const MARCA = 'KALLPA';
  const AZUL = '#101C2C';

  const MAX_NEGOCIOS = 40;
  const MAX_LOGO = 80000; // letras: una imagen de unos 60 KB

  const esObjeto = function (x) { return !!x && typeof x === 'object' && !Array.isArray(x); };

  // El correo en minúsculas, o null. Un solo destinatario: ni comas, ni espacios, ni saltos de línea
  function correo(x) {
    if (typeof x !== 'string') return null;
    const c = x.trim().toLowerCase();
    return c.length <= 120 && /^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9_+-])?@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(c) && !/\.\./.test(c) ? c : null;
  }

  function pedido(x) {
    const c = esObjeto(x) && correo(x.correo);
    if (!c || !Number.isInteger(x.digito) || x.digito < 0 || x.digito > 9 || typeof x.nrus !== 'boolean') return null;
    return { correo: c, digito: x.digito, nrus: x.nrus };
  }

  // La cartera del asesor: lista cerrada de datos. Un número de 8 cifras o más en el nombre sería un DNI o un RUC: se quita
  function negocios(x) {
    if (!Array.isArray(x)) return null;
    const monto = function (v) { return typeof v === 'string' && /^[\d\s.,]{1,18}$/.test(v) ? v : ''; };
    return x.filter(esObjeto).slice(0, MAX_NEGOCIOS).map(function (n) {
      return {
        alias: typeof n.alias === 'string' ? n.alias.replace(/\d(?:[\s.-]?\d){7,}/g, '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40) : '',
        digito: typeof n.digito === 'string' && /^\d$/.test(n.digito) ? n.digito : '',
        tipo: n.tipo === 'juridica' ? 'juridica' : 'natural',
        ventas: monto(n.ventas), compras: monto(n.compras),
        factura: n.factura === 'si' || n.factura === 'no' ? n.factura : ''
      };
    });
  }

  // Cómo se llama y su celular. null si el nombre falta
  function persona(x) {
    const n = esObjeto(x) && typeof x.nombre === 'string' ? x.nombre.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) : '';
    const c = esObjeto(x) && typeof x.celular === 'string' ? x.celular.replace(/\D/g, '').replace(/^51(?=9\d{8}$)/, '') : '';
    return n ? { nombre: n, celular: /^9\d{8}$/.test(c) ? c : '' } : null;
  }

  // Solo imágenes de puntos: un SVG podría traer código
  function logo(x) {
    return typeof x === 'string' && x.length <= MAX_LOGO && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(x) ? x : null;
  }

  /* El aviso que toca hoy para un dígito, o null. Hay dos: «pronto» (faltan 2 o 3 días) y «ultimo» (mañana u hoy).
   * Es un rango, no un día exacto, para que un día sin servicio no deje a nadie sin aviso. */
  function toca(cronograma, digito, hoy) {
    const p = cronograma.proximos(Number(digito), hoy, 1).proximos[0];
    if (!p || p.dias > 3) return null;
    return { clave: p.clave, fecha: p.fecha, dias: p.dias, tipo: p.dias >= 2 ? 'pronto' : 'ultimo' };
  }

  function hoyEnPeru(ahora) { return new Date((ahora || Date.now()) - 5 * 3600000).toISOString().slice(0, 10); }

  const escapar = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };

  // parrafos: [texto]; boton: [texto, url]; pie: [texto, url opcional]
  function armar(asunto, titulo, parrafos, boton, pie) {
    const texto = [titulo, ''].concat(parrafos, boton ? ['', boton[0] + ': ' + boton[1]] : [], '', pie[0] + (pie[1] ? ': ' + pie[1] : '')).join('\n');
    const html = '<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#0f172a;font-size:17px;line-height:1.5">'
      + '<p style="margin:0 0 16px;font-weight:bold;color:' + AZUL + '">' + MARCA + '</p>'
      + '<h1 style="margin:0 0 12px;font-size:24px;line-height:1.2">' + escapar(titulo) + '</h1>'
      + parrafos.map(function (p) { return '<p style="margin:0 0 12px">' + escapar(p) + '</p>'; }).join('')
      + (boton ? '<p style="margin:20px 0"><a href="' + escapar(boton[1]) + '" style="display:inline-block;background:' + AZUL + ';color:#ffffff;padding:14px 22px;border-radius:12px;font-weight:bold;text-decoration:none">' + escapar(boton[0]) + '</a></p>' : '')
      + '<p style="margin:24px 0 0;font-size:14px;color:#475569">' + (pie[1] ? '<a href="' + escapar(pie[1]) + '" style="color:#475569">' + escapar(pie[0]) + '</a>' : escapar(pie[0])) + '</p></div>';
    return { asunto: asunto, texto: texto, html: html };
  }

  return function crearAvisos(Y, cronograma) {
    const dia = function (iso) { return Y.fechaLarga(iso).replace(/ de \d{4}$/, ''); };
    const mes = function (clave) { return Y.MESES[Number(clave.slice(5)) - 1]; };
    const cuando = function (d) { return d === 0 ? 'vence hoy' : d === 1 ? 'vence mañana' : 'vence en ' + d + ' días'; };
    const SI_NO_FUISTE = ['Si no lo pediste tú, no hagas nada: no te escribiremos.'];
    return {
      correo: correo, pedido: pedido, negocios: negocios, persona: persona, logo: logo, hoyEnPeru: hoyEnPeru, MAX_NEGOCIOS: MAX_NEGOCIOS, MAX_LOGO: MAX_LOGO,
      toca: function (digito, hoy) { return toca(cronograma, digito, hoy); },

      confirmar: function (url) {
        return armar('Confirma tus avisos de ' + MARCA, 'Un toque y quedan activos', ['Te escribiremos 3 días antes y 1 día antes de cada fecha de SUNAT.', 'El botón sirve por 24 horas.'], ['Activar mis avisos', url], SI_NO_FUISTE);
      },
      verificar: function (nombre, url) {
        return armar('Confirma tu cuenta de ' + MARCA, 'Hola' + (nombre ? ', ' + nombre : '') + '. Confirma tu correo', ['Toca el botón y tu cuenta queda lista.', 'Sirve por 24 horas y una sola vez.'], ['Confirmar mi cuenta', url], ['Si no creaste esta cuenta, no toques el botón: sin eso, la cuenta no se crea.']);
      },
      yaTienes: function (url) {
        return armar('Ya tienes una cuenta en ' + MARCA, 'Ya tienes una cuenta', ['Alguien quiso crear otra con este correo. Si fuiste tú, entra con tu contraseña de siempre.', '¿No la recuerdas? Con el botón creas una nueva. Sirve por 1 hora.'], ['Crear otra contraseña', url], ['Si no fuiste tú, no hagas nada: tu cuenta está igual.']);
      },
      recuperar: function (url) {
        return armar('Crea otra contraseña de ' + MARCA, 'Crea otra contraseña', ['Toca el botón y escribe la nueva.', 'Sirve por 1 hora y una sola vez.'], ['Crear otra contraseña', url], ['Si no lo pediste tú, no hagas nada: tu contraseña sigue igual.']);
      },
      // mio: lo que Yanapa ya calculó con su cuenta, { total } o { falta: true }. Sin cuenta, null
      vence: function (t, nrus, inicio, baja, mio) {
        const sire = nrus ? null : cronograma.fechaRegistros(t.digito, t.clave);
        return armar('Tu declaración de ' + mes(t.clave) + ' ' + cuando(t.dias), 'Declara y paga hasta el ' + dia(t.fecha),
          ['Te toca lo de ' + mes(t.clave) + ', según el último dígito de tu RUC (' + t.digito + ').'].concat(
            mio ? [mio.falta ? 'Aún no anotaste tus ventas de ' + mes(t.clave) + '. Anótalas y te digo cuánto pagas.' : 'Tu declaración ya está preparada: pagas ' + Y.soles(mio.total) + '.'] : [],
            sire ? [sire < t.hoy ? 'Si aún no confirmaste tus ventas y compras en el SIRE, hazlo antes de declarar.' : 'Antes, confirma tus ventas y compras en el SIRE, hasta el ' + dia(sire) + '.'] : [],
            [MARCA + ' nunca te pide tu Clave SOL.']),
          [mio && !mio.falta ? 'Ver mi declaración' : 'Ver cuánto pago', inicio + '/#declarar'], ['Ya no quiero estos avisos', baja]);
      },
      // filas: [{ alias, clave, fecha, dias }]
      cartera: function (filas, inicio) {
        return armar(filas.length === 1 ? '1 cliente vence pronto' : filas.length + ' clientes vencen pronto', 'Fechas de tus clientes',
          filas.map(function (f) { return f.alias + ': ' + mes(f.clave) + ' ' + cuando(f.dias) + ' (' + dia(f.fecha) + ').'; }),
          ['Abrir mi cartera', inicio + '/#asesor'], ['Para dejar de recibirlos, apaga los avisos en el modo asesor.']);
      },
      // Lo que el asesor le manda a su cliente por WhatsApp. No lleva el nombre: así no viaja en el enlace
      paraCliente: function (p) {
        return 'Hola. Te recuerdo que tu declaración de ' + mes(p.clave) + ' ' + cuando(p.dias) + ': ' + dia(p.fecha) + '. Envíame tus ventas y compras del mes para tenerla lista a tiempo.';
      }
    };
  };
});
