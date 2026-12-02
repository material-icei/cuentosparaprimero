/* =========================================================
   BIBLIOTECA MÁGICA · FLIPBOOK DE CUENTOS
   Efecto de libro con StPageFlip: tamaño automático,
   una o dos páginas según la pantalla, flechas, teclado,
   deslizar con el dedo y pantalla completa.
   ========================================================= */

(function () {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const escenario = $('#escenario');
  const soporte = $('#soporte');
  const libroEl = $('#libro');
  const paginasEl = document.querySelectorAll('#libro .page');
  const btnAnterior = $('#btnAnterior');
  const btnSiguiente = $('#btnSiguiente');
  const btnPantalla = $('#btnPantalla');
  const indicador = $('#indicador');
  const barraProgreso = $('#barraProgreso');

  const PROPORCION = 600 / 800;          // ancho / alto de cada página (3:4)
  const TOTAL = paginasEl.length;
  const ULTIMA = TOTAL - 1;
  const ESCENAS = document.querySelectorAll('#libro .pagina-texto').length;

  let libro = null;
  let apaisado = true;
  let anchoPagina = 0;

  /* ---------- 1. Tamaño: el libro entra entero en la pantalla ---------- */
  function calcularTamano() {
    const e = getComputedStyle(escenario);
    const ancho = escenario.clientWidth - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight);
    const alto = escenario.clientHeight - parseFloat(e.paddingTop) - parseFloat(e.paddingBottom);
    const altoDoble = Math.min(alto, (ancho / 2) / PROPORCION);
    const altoSimple = Math.min(alto, ancho / PROPORCION);
    apaisado = altoDoble >= altoSimple * 0.8 && ancho >= 520;     // dos páginas o una
    const altoPagina = Math.floor(apaisado ? altoDoble : altoSimple);
    anchoPagina = Math.floor(altoPagina * PROPORCION);
    soporte.style.width = (apaisado ? anchoPagina * 2 : anchoPagina) + 'px';
    return apaisado ? Math.floor(anchoPagina * 0.9) : anchoPagina + 1;
  }

  function ajustar() {
    const minWidth = calcularTamano();
    if (libro) {
      libro.getSettings().minWidth = minWidth;
      libro.update();
      actualizarUI();
    }
    return minWidth;
  }

  /* ---------- 2. Crear el libro ---------- */
  function crearLibro() {
    libro = new St.PageFlip(libroEl, {
      width: 600,
      height: 800,
      size: 'stretch',
      minWidth: ajustar(),
      maxWidth: 3000,
      minHeight: 200,
      maxHeight: 4000,
      autoSize: true,
      showCover: true,            // tapa y contratapa como hojas duras
      usePortrait: true,          // una página en pantallas angostas
      drawShadow: true,
      maxShadowOpacity: 0.55,
      flippingTime: 900,
      useMouseEvents: true,       // también se puede pasar arrastrando la esquina
      mobileScrollSupport: false,
      startZIndex: 0
    });
    libro.loadFromHTML(paginasEl);
    libro.on('flip', actualizarUI);
    libro.on('changeOrientation', ajustar);
    libro.on('init', actualizarUI);
    actualizarUI();
  }

  function visibles(i) {
    if (i === undefined) i = libro ? libro.getCurrentPageIndex() : 0;
    const dos = libro && libro.getOrientation() === 'landscape';
    if (!dos) return [i];
    if (i === 0) return [0];
    if (i === ULTIMA && TOTAL % 2 === 0) return [i];
    const izq = i % 2 === 1 ? i : i - 1;
    return [izq, izq + 1];
  }

  /* ---------- 3. Navegación ---------- */
  const ocupado = () => !libro || libro.getState() !== 'read';

  function siguiente() {
    if (ocupado()) return;
    const v = visibles();
    if (v.includes(ULTIMA)) return;
    centrarTapa(visibles(Math.min(v[v.length - 1] + 1, ULTIMA)));
    libro.flipNext();
  }
  function anterior() {
    if (ocupado()) return;
    const v = visibles();
    if (v.includes(0)) return;
    centrarTapa(visibles(Math.max(v[0] - 1, 0)));
    libro.flipPrev();
  }
  function irA(p) {
    if (ocupado()) return;
    centrarTapa(visibles(p));
    libro.flip(p);
  }

  /* La tapa y la contratapa se ven centradas, como un libro cerrado */
  function centrarTapa(v) {
    let dx = 0;
    if (apaisado && v.length === 1) dx = v[0] === 0 ? -anchoPagina / 2 : anchoPagina / 2;
    soporte.style.transform = `translateX(${dx}px)`;
  }

  /* ---------- 4. Indicador y progreso ---------- */
  function actualizarUI() {
    if (!libro) return;
    const v = visibles();
    const ult = v[v.length - 1];
    btnAnterior.disabled = v[0] === 0;
    btnSiguiente.disabled = ult === ULTIMA;

    // Cada escena = ilustración + texto. Se muestra "página X de N".
    let txt;
    if (v[0] === 0) txt = 'TAPA';
    else if (v.includes(ULTIMA) && v.length === 1) txt = 'CONTRATAPA';
    else if (v[0] > ESCENAS * 2) txt = 'FIN';
    else txt = `PÁGINA ${Math.ceil(v[0] / 2)} DE ${ESCENAS}`;
    indicador.textContent = txt;

    const prog = Math.round((ult / ULTIMA) * 100);
    barraProgreso.style.width = prog + '%';
    barraProgreso.parentElement.setAttribute('aria-valuenow', prog);
    centrarTapa(v);
  }

  /* ---------- Pantalla completa ---------- */
  function alternarPantalla() {
    const d = document;
    if (!(d.fullscreenElement || d.webkitFullscreenElement)) {
      const el = d.documentElement;
      (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
    } else {
      (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    }
  }
  function alCambiarPantalla() {
    const en = !!(document.fullscreenElement || document.webkitFullscreenElement);
    document.body.classList.toggle('pantalla-completa', en);
    btnPantalla.title = en ? 'Salir de pantalla completa' : 'Pantalla completa';
    setTimeout(ajustar, 150);
  }
  if (!document.documentElement.requestFullscreen && !document.documentElement.webkitRequestFullscreen) {
    btnPantalla.style.display = 'none';       // iPhone no lo permite
  }

  /* Deslizar con el dedo o arrastrar la esquina lo maneja StPageFlip (useMouseEvents). */

  /* ---------- Eventos ---------- */
  btnSiguiente.addEventListener('click', siguiente);
  btnAnterior.addEventListener('click', anterior);
  btnPantalla.addEventListener('click', alternarPantalla);
  document.addEventListener('fullscreenchange', alCambiarPantalla);
  document.addEventListener('webkitfullscreenchange', alCambiarPantalla);
  libroEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ir="inicio"]');
    if (b) { e.stopPropagation(); irA(0); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') siguiente();
    if (e.key === 'ArrowLeft') anterior();
    if (e.key === 'Home') irA(0);
  });
  let espera = null;
  window.addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(ajustar, 120); });

  crearLibro();
})();
