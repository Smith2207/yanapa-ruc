/* Yanapa RUC · la voz que cuenta
 *
 * La voz del dispositivo lee todo igual. Para que suene a alguien contando una historia, el texto se parte
 * en frases y cada una se dice con su tono: más aguda y ágil si es alegre, sube en las preguntas, más grave
 * y lenta cuando advierte, más bajita cuando calma. Después de cada frase hay una pausa propia.
 *
 * Una frase es un par [tono, texto]. Los textos con datos de la persona se piden con { local: true }:
 * solo los lee una voz instalada en el dispositivo, así no viajan a ningún servicio.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaVoz = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // tono y ritmo: 1 es el normal de la voz · volumen: 0 a 1 · pausa: milisegundos de silencio al terminar
  const TONOS = {
    alegre: { tono: 1.24, ritmo: 1.08, volumen: 1, pausa: 140 },
    sube: { tono: 1.2, ritmo: 1.03, volumen: 1, pausa: 280 },
    cuenta: { tono: 1.11, ritmo: 1.01, volumen: 1, pausa: 140 },
    dato: { tono: 1.06, ritmo: 0.93, volumen: 1, pausa: 200 },
    cierre: { tono: 1.04, ritmo: 0.96, volumen: 0.97, pausa: 0 },
    calma: { tono: 1, ritmo: 0.94, volumen: 0.88, pausa: 220 },
    ojo: { tono: 0.95, ritmo: 0.89, volumen: 0.94, pausa: 320 }
  };
  const SUSPENSO = 420;   // silencio después de unos puntos suspensivos
  const TRAS_CORTE = 80;  // en Android, hablar justo después de cortar se pierde
  const VAIVEN = [0, 0.02, -0.015, 0.01]; // dos frases con el mismo tono no suenan calcadas

  /* ---------- qué se dice ---------- */

  const SIGLAS = [
    [/\bNRUS\b/g, 'Nuevo Rus'], [/\bRUS\b/g, 'Rus'], [/\bRER\b/g, 'Rer'], [/\bRMT\b/g, 'erre eme te'], [/\bMYPE\b/g, 'mype'],
    [/\bRUC\b/g, 'Ruc'], [/\bSUNAT\b/g, 'Sunat'], [/\bSIRE\b/g, 'Sire'], [/\bSOL\b/g, 'Sol'], [/\bTIM\b/g, 'tim'],
    [/\bIGV\b/g, 'i ge ve'], [/\bUIT\b/g, 'u i te'], [/\bDNI\b/g, 'de ene i'], [/\bQR\b/g, 'cu erre'], [/\bPDF\b/g, 'pe de efe']
  ];

  // Escribe el texto como se dice: "S/ 1 050 (IGV 18 %)" → "1050 soles, i ge ve 18 por ciento"
  function paraVoz(texto) {
    let s = String(texto).replace(/[   ]/g, ' ');
    for (let previo = null; previo !== s;) { previo = s; s = s.replace(/(\d) (\d{3})(?!\d)/g, '$1$2'); }
    s = s.replace(/S\/ ?(\d+),(\d\d)(?!\d)/g, '$1 soles con $2 céntimos')
      .replace(/S\/ ?1(?![\d,])/g, '1 sol')
      .replace(/S\/ ?(\d+(?:,\d+)?)/g, '$1 soles')
      .replace(/ ?%/g, ' por ciento')
      .replace(/N\.º/g, 'número');
    SIGLAS.forEach(function (x) { s = s.replace(x[0], x[1]); });
    return s.replace(/["«»“”]/g, '')
      .replace(/ *[(·→] */g, ', ').replace(/\)/g, ',').replace(/ [—–] /g, ', ')
      .replace(/ +/g, ' ').replace(/ ,/g, ',').replace(/(, ?)+,/g, ',').replace(/, ?([.;:!?…])/g, '$1').replace(/,(?=[^\s\d])/g, ', ')
      .replace(/^[, ]+|[, ]+$/g, '');
  }

  const ABREVIATURA = /(^|[\s.(])([A-ZÑ]|art|arts|inc|núm|pág|aprox|[Ee]j)\.$/;
  const ADVIERTE = /\b(ojo|cuidado|nunca|venció|multas?|pasaste|superaste|peligro)\b|\bno (puedes|pases|olvides)\b|\bdebes (pasar|cambiar)\b/i;
  const CON_DATO = /S\/|\d ?%|\d de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|setiembre|octubre|noviembre|diciembre)/i;

  function tonoDe(frase, esLaUltima) {
    if (/\?["»”)]*$/.test(frase)) return 'sube';
    if (/!["»”)]*$/.test(frase)) return 'alegre';
    if (ADVIERTE.test(frase)) return 'ojo';
    if (CON_DATO.test(frase)) return 'dato';
    return esLaUltima ? 'cierre' : 'cuenta';
  }

  // Parte un texto corrido en frases y le pone a cada una la entonación que le va
  function frasear(texto) {
    const partes = String(texto).replace(/\s+/g, ' ').trim().match(/[^.!?]+(?:[.!?]+["»”)]*|$)/g) || [];
    const frases = [];
    let junto = '';
    partes.forEach(function (p) {
      junto += p;
      if (ABREVIATURA.test(junto.trim())) return; // "art. 25" no termina ahí
      if (junto.trim()) frases.push(junto.trim());
      junto = '';
    });
    if (junto.trim()) frases.push(junto.trim());
    return frases.map(function (f, i) { return [tonoDe(f, i > 0 && i === frases.length - 1), f]; });
  }

  // "Pero ojo… hay un límite" se dice en dos partes, con suspenso en medio
  function trozos(frase) {
    const t = frase.match(/[^…]+…?/g) || [];
    return t.map(function (x) { return x.trim(); }).filter(Boolean);
  }

  // Tiempo para leer una frase con calma cuando no hay voz
  function tiempoLectura(frase) { return Math.max(1900, 900 + frase.length * 55); }

  /* ---------- con qué voz ---------- */

  const VOCES_RARAS = /eddy|flo\b|grandma|grandpa|abuel|rocko|reed|sandy|shelley|albert|bad news|bells|boing|bubbles|cellos|jester|organ|trinoids|whisper|zarvox|superstar|wobble|bahh|junior|ralph|fred|kathy|good news|hysterical|deranged|pipe|eloquence/i;
  const NATURAL = /natural|neural|online|pr[eé]mium|enhanced|mejorad[ao]|siri|google/i;

  // En Apple la misma voz puede estar en varias calidades con un solo nombre; el identificador las distingue
  function senas(v) { return (v.name || '') + ' ' + (v.voiceURI || ''); }

  // Prefiere las voces naturales y el español de Perú o Latinoamérica; evita las de efecto
  function puntajeVoz(v) {
    const n = senas(v), l = (v.lang || '').replace('_', '-');
    if (!/^es/i.test(l)) return -1;
    let p = 0;
    if (/es-PE/i.test(l)) p += 40;
    else if (/es-(419|MX|US|CO|AR|CL|EC|BO|VE|UY|PY|CR|GT|HN|NI|PA|SV|DO|PR|CU)/i.test(l)) p += 30;
    else p += 10;
    if (/natural|neural/i.test(n)) p += 60;
    if (/online|pr[eé]mium|enhanced|mejorad[ao]|siri/i.test(n)) p += 40;
    if (/pr[eé]mium/i.test(n)) p += 5;
    if (/super-compact/i.test(n)) p -= 15;
    if (/google/i.test(n)) p += 35;
    if (/camila|dalia|paloma|paulina|elvira|m[oó]nica|marisol|sabina|helena|lupe|pen[eé]lope|ximena|salom[eé]|catalina|elena/i.test(n)) p += 10;
    if (VOCES_RARAS.test(n)) p -= 100;
    return p;
  }
  function elegirVoz(voces, op) {
    const soloLocal = !!(op && op.local);
    return (voces || []).filter(function (v) { return puntajeVoz(v) >= 0 && (!soloLocal || v.localService !== false); })
      .sort(function (a, b) { return puntajeVoz(b) - puntajeVoz(a); })[0] || null;
  }

  // Una voz natural ya entona sola: se le pide menos variación para que no suene forzada
  function ajustar(nombre, i, natural) {
    const t = TONOS[nombre] || TONOS.cuenta, k = natural ? 0.6 : 1;
    const r = function (x) { return Math.round(x * 1000) / 1000; };
    return { tono: r((1 + (t.tono - 1) * k) * (1 + VAIVEN[(i || 0) % VAIVEN.length])), ritmo: r(1 + (t.ritmo - 1) * k), volumen: t.volumen, pausa: t.pausa };
  }

  /* ---------- decirlo, frase por frase ---------- */

  /* e: { synth, Frase, esperar, dejar, ahora, enLinea } son las piezas del navegador (en las pruebas, de mentira).
   * Siempre hay una sola historia: empezar otra corta la anterior. */
  function crearNarrador(e) {
    const s = e.synth;
    let turno = 0, reloj = null, actual = null, latencia = 0;
    let dicha = null; // Chrome puede perder el aviso de término si nadie guarda la frase

    function parar() {
      const cortada = actual;
      turno++;
      actual = dicha = null;
      if (reloj !== null) { e.dejar(reloj); reloj = null; }
      if (s.speaking || s.pending) s.cancel();
      if (cortada && cortada.alCortar) cortada.alCortar();
    }

    /* op.local: solo voces del dispositivo · op.desde: número de la primera frase en la historia
     * op.alFrase(i): empieza la frase i · op.alTerminar: dijo todo · op.alCortar: otra la interrumpió
     * op.alFallar: el navegador no deja hablar (todavía) */
    function contar(frases, op) {
      op = op || {};
      const lista = [];
      frases.forEach(function (f, n) {
        trozos(f[1]).forEach(function (t, j, a) { lista.push({ n: n, tono: f[0], texto: t, suspenso: j < a.length - 1 }); });
      });
      const ocupado = s.speaking || s.pending;
      parar();
      const mio = turno;
      let avisada = -1, sinRed = false;
      actual = op;

      function cerrar(aviso) { if (reloj !== null) { e.dejar(reloj); reloj = null; } turno++; actual = dicha = null; if (aviso) aviso(); }

      function decir(k) {
        if (mio !== turno) return;
        if (k >= lista.length) { cerrar(op.alTerminar); return; }
        const x = lista[k];
        if (x.n !== avisada) { avisada = x.n; if (op.alFrase) op.alFrase(x.n); if (mio !== turno) return; }
        const voz = elegirVoz(s.getVoices(), { local: op.local || sinRed || (e.enLinea && !e.enLinea()) });
        const a = ajustar(x.tono, k + (op.desde || 0), !!voz && NATURAL.test(senas(voz)));
        const dice = paraVoz(x.texto), u = new e.Frase(dice);
        if (voz) { u.voice = voz; u.lang = voz.lang; } else u.lang = 'es-PE';
        u.pitch = a.tono; u.rate = a.ritmo; u.volume = a.volumen;

        let cerrada = false;
        const pedida = e.ahora();
        function sigue(pausa, repetir) {
          if (cerrada || mio !== turno) return;
          cerrada = true;
          if (reloj !== null) e.dejar(reloj);
          reloj = e.esperar(Math.max(0, pausa - latencia), function () { reloj = null; decir(repetir ? k : k + 1); });
        }
        u.onstart = function () { latencia = Math.min(250, Math.max(0, e.ahora() - pedida)); };
        u.onend = function () { sigue(x.suspenso ? SUSPENSO : a.pausa); };
        u.onerror = function (ev) {
          if (cerrada || mio !== turno) return;
          const error = ev && ev.error;
          if (error === 'not-allowed') { cerrada = true; cerrar(op.alFallar); return; }
          if (error === 'interrupted' || error === 'canceled') { cerrada = true; cerrar(op.alCortar); return; }
          // Sin internet falla la voz en línea: repite la frase con la del dispositivo
          if (!sinRed && voz && voz.localService === false) { sinRed = true; sigue(0, true); return; }
          sigue(0);
        };
        dicha = u;
        // Algunos navegadores no avisan que terminaron: pasado un tiempo prudente, sigue igual
        reloj = e.esperar(4000 + dice.length * 130, function () { reloj = null; sigue(0); });
        s.speak(u);
      }

      if (ocupado) reloj = e.esperar(TRAS_CORTE, function () { reloj = null; decir(0); });
      else decir(0);
      return function () { if (mio === turno) parar(); };
    }
    return { contar: contar, parar: parar };
  }

  /* ---------- en el navegador ---------- */

  let narrador = null;
  function hayVoz() { return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window; }
  function elNarrador() {
    if (!narrador && hayVoz()) {
      narrador = crearNarrador({
        synth: window.speechSynthesis, Frase: window.SpeechSynthesisUtterance,
        esperar: function (ms, f) { return window.setTimeout(f, ms); }, dejar: function (t) { window.clearTimeout(t); },
        ahora: function () { return performance.now(); }, enLinea: function () { return navigator.onLine !== false; }
      });
    }
    return narrador;
  }
  // Pide la lista de voces al abrir la página: el navegador tarda en darla, y sin ella la primera frase saldría con otra voz
  function preparar() { if (hayVoz()) window.speechSynthesis.getVoices(); }
  function contar(frases, op) { const n = elNarrador(); return n ? n.contar(frases, op) : function () {}; }
  function callar() { const n = elNarrador(); if (n) n.parar(); }
  // Los navegadores solo dejan hablar después de un toque, y el iPhone además pide decir algo en ese mismo toque
  function despertar() {
    if (!hayVoz()) return;
    const s = window.speechSynthesis;
    if (s.speaking || s.pending) return;
    const u = new window.SpeechSynthesisUtterance(' ');
    u.volume = 0;
    s.speak(u);
  }
  // ¿Hay una voz propia en español? Si el navegador no da la lista, se intenta con la voz del sistema
  function puedeLeerTusDatos() {
    if (!hayVoz()) return false;
    const v = window.speechSynthesis.getVoices();
    return !v.length || !!elegirVoz(v, { local: true });
  }

  return {
    TONOS: TONOS, paraVoz: paraVoz, frasear: frasear, tiempoLectura: tiempoLectura, puntajeVoz: puntajeVoz, elegirVoz: elegirVoz, ajustar: ajustar,
    crearNarrador: crearNarrador, hayVoz: hayVoz, preparar: preparar, contar: contar, callar: callar, despertar: despertar, puedeLeerTusDatos: puedeLeerTusDatos
  };
});
