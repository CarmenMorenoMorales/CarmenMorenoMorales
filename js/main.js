/* =========================================================
   Carmen Moreno Morales — Portfolio
   Script único: menú móvil, carrusel de proyectos, detalle de
   proyecto (con enlace propio por URL), visor de fotos con
   navegación, animaciones de entrada y año del pie.
   ========================================================= */

(function () {
  'use strict';

  var animacionReducida = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Foco atrapado dentro de las ventanas ----------
     Sin esto, con el detalle abierto el tabulador se escapaba a la pagina
     de detras. Se apila por capas: el lightbox puede abrirse sobre el
     detalle y al cerrarse debe devolver el bloqueo al detalle, no quitarlo. */
  var foco = (function () {
    var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), ' +
                    'textarea:not([disabled]), select:not([disabled]), ' +
                    '[tabindex]:not([tabindex="-1"])';
    var capas = [];
    var soportaInert = 'inert' in HTMLElement.prototype;

    function refrescar() {
      var arriba = capas.length ? capas[capas.length - 1] : null;
      Array.prototype.forEach.call(document.body.children, function (el) {
        if (el.tagName === 'SCRIPT') return;
        el.inert = !!(arriba && el !== arriba);
      });
    }

    function visibles(ventana) {
      return Array.prototype.filter.call(ventana.querySelectorAll(FOCUSABLE), function (el) {
        return el.offsetWidth || el.offsetHeight || el.getClientRects().length;
      });
    }

    return {
      atrapar: function (ventana) {
        capas.push(ventana);
        if (soportaInert) refrescar();
      },
      soltar: function (ventana) {
        var i = capas.indexOf(ventana);
        if (i !== -1) capas.splice(i, 1);
        if (soportaInert) refrescar();
      },
      // Respaldo para navegadores sin inert: cicla el tabulador a mano
      ciclar: function (e) {
        if (e.key !== 'Tab' || !capas.length) return;
        var ventana = capas[capas.length - 1];
        var lista = visibles(ventana);
        if (!lista.length) return;
        var primero = lista[0], ultimo = lista[lista.length - 1];
        if (!ventana.contains(document.activeElement)) {
          e.preventDefault(); primero.focus();
        } else if (e.shiftKey && document.activeElement === primero) {
          e.preventDefault(); ultimo.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault(); primero.focus();
        }
      }
    };
  })();

  document.addEventListener('keydown', function (e) { foco.ciclar(e); });

  /* ---------- Menú móvil ---------- */
  var botonMenu = document.getElementById('menu-btn');
  var nav = document.getElementById('nav');

  if (botonMenu && nav) {
    var alternarMenu = function (abrir) {
      document.body.classList.toggle('nav-abierta', abrir);
      document.body.classList.toggle('sin-scroll', abrir);
      botonMenu.setAttribute('aria-expanded', String(abrir));
      botonMenu.setAttribute('aria-label', abrir ? 'Cerrar menú' : 'Abrir menú');
    };

    botonMenu.addEventListener('click', function () {
      alternarMenu(!document.body.classList.contains('nav-abierta'));
    });

    // En móvil el menú tapa la pantalla entera: al pulsar un enlace se cierra
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) alternarMenu(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.body.classList.contains('nav-abierta')) {
        alternarMenu(false);
      }
    });
  }

  /* ---------- Carrusel ---------- */
  var carrusel = document.querySelector('.carrusel');

  if (carrusel) {
    var pista = carrusel.querySelector('.carrusel__pista');
    var items = Array.prototype.slice.call(pista.querySelectorAll('.carrusel__item'));
    var anterior = carrusel.querySelector('.carrusel__btn--anterior');
    var siguiente = carrusel.querySelector('.carrusel__btn--siguiente');
    var contenedorPuntos = carrusel.querySelector('.carrusel__puntos');
    var contador = carrusel.querySelector('.carrusel__contador');
    var puntos = [];

    if (contenedorPuntos) {
      items.forEach(function (item, i) {
        var punto = document.createElement('button');
        punto.type = 'button';
        punto.className = 'carrusel__punto';
        punto.setAttribute('aria-label', 'Ir al proyecto ' + (i + 1));
        punto.addEventListener('click', function () { irA(i); });
        contenedorPuntos.appendChild(punto);
        puntos.push(punto);
      });
    }

    var indiceActual = function () {
      // El item cuyo borde izquierdo está más cerca del scroll actual
      var mejor = 0;
      var minima = Infinity;
      items.forEach(function (item, i) {
        var distancia = Math.abs(item.offsetLeft - pista.scrollLeft);
        if (distancia < minima) { minima = distancia; mejor = i; }
      });
      return mejor;
    };

    var irA = function (i) {
      var destino = items[Math.max(0, Math.min(i, items.length - 1))];
      pista.scrollTo({
        left: destino.offsetLeft,
        behavior: animacionReducida ? 'auto' : 'smooth'
      });
    };

    var actualizar = function () {
      var i = indiceActual();
      puntos.forEach(function (punto, j) {
        punto.setAttribute('aria-current', String(j === i));
      });
      if (contador) contador.textContent = (i + 1) + ' / ' + items.length;
      if (anterior) anterior.disabled = pista.scrollLeft <= 4;
      if (siguiente) {
        // Margen de 4px: los navegadores no siempre llegan al máximo exacto
        siguiente.disabled = pista.scrollLeft + pista.clientWidth >= pista.scrollWidth - 4;
      }
    };

    if (anterior) anterior.addEventListener('click', function () { irA(indiceActual() - 1); });
    if (siguiente) siguiente.addEventListener('click', function () { irA(indiceActual() + 1); });

    pista.addEventListener('scroll', function () {
      window.clearTimeout(pista._temporizador);
      pista._temporizador = window.setTimeout(actualizar, 90);
    }, { passive: true });

    window.addEventListener('resize', actualizar);
    actualizar();
  }

  /* ---------- Detalle de proyecto ---------- */
  var detalle = document.getElementById('detalle');

  if (detalle) {
    var cuerpoDetalle = detalle.querySelector('.detalle__cuerpo');
    var cerrarDetalle = detalle.querySelector('.detalle__cerrar');
    var focoPrevio = null;
    var abiertoAhora = null;

    var montarVideo = function () {
      var hueco = cuerpoDetalle.querySelector('[data-video]');
      if (!hueco) return;
      // El iframe se crea al abrir, no al cargar: si no, la página
      // arrastraría nueve reproductores de YouTube desde el principio.
      var iframe = document.createElement('iframe');
      iframe.src = 'https://www.youtube-nocookie.com/embed/' +
                   hueco.getAttribute('data-video') + '?autoplay=1&rel=0&modestbranding=1';
      iframe.title = hueco.getAttribute('data-titulo') || 'Reproductor de vídeo';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; ' +
                     'gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      hueco.appendChild(iframe);
    };

    var abrirDetalle = function (clave, actualizarUrl) {
      var fuente = document.getElementById('fuente-' + clave);
      if (!fuente) return;

      focoPrevio = document.activeElement;
      abiertoAhora = clave;

      cuerpoDetalle.innerHTML = fuente.innerHTML;
      montarVideo();
      cuerpoDetalle.scrollTop = 0;

      detalle.hidden = false;
      detalle.scrollTop = 0;
      document.body.classList.add('sin-scroll');
      foco.atrapar(detalle);
      requestAnimationFrame(function () { detalle.classList.add('visible'); });
      if (cerrarDetalle) cerrarDetalle.focus();

      if (actualizarUrl && window.history.pushState) {
        window.history.pushState({ proyecto: clave }, '', '#' + clave);
      }
    };

    var cerrar = function (actualizarUrl) {
      if (detalle.hidden) return;
      abiertoAhora = null;
      foco.soltar(detalle);
      detalle.classList.remove('visible');
      document.body.classList.remove('sin-scroll');
      window.setTimeout(function () {
        detalle.hidden = true;
        cuerpoDetalle.innerHTML = '';   // detiene el vídeo
      }, 300);

      if (actualizarUrl && window.history.pushState) {
        window.history.pushState({}, '', window.location.pathname + window.location.search);
      }
      if (focoPrevio) { focoPrevio.focus(); focoPrevio = null; }
    };

    document.addEventListener('click', function (e) {
      var disparador = e.target.closest('[data-proyecto]');
      if (!disparador) return;
      e.preventDefault();
      abrirDetalle(disparador.getAttribute('data-proyecto'), true);
    });

    if (cerrarDetalle) cerrarDetalle.addEventListener('click', function () { cerrar(true); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !detalle.hidden) cerrar(true);
    });

    // Atrás y adelante del navegador, y enlaces directos a un proyecto
    window.addEventListener('popstate', function () {
      var clave = window.location.hash.replace('#', '');
      if (clave && document.getElementById('fuente-' + clave)) {
        if (clave !== abiertoAhora) abrirDetalle(clave, false);
      } else {
        cerrar(false);
      }
    });

    var claveInicial = window.location.hash.replace('#', '');
    if (claveInicial && document.getElementById('fuente-' + claveInicial)) {
      abrirDetalle(claveInicial, false);
    }
  }

  /* ---------- Visor de fotos ----------
     Las fotos de un mismo contenedor [data-galeria] forman una serie: se
     recorren con las flechas, el teclado o deslizando el dedo. */
  var lightbox = document.getElementById('lightbox');

  if (lightbox) {
    var marcoLightbox = lightbox.querySelector('.lightbox__marco');
    var pieLightbox = lightbox.querySelector('.lightbox__pie');
    var cerrarLightbox = lightbox.querySelector('.lightbox__cerrar');
    var serie = [];
    var posicion = 0;

    var crearFlecha = function (clase, etiqueta, icono, paso) {
      var boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'lightbox__nav ' + clase;
      boton.setAttribute('aria-label', etiqueta);
      boton.innerHTML = '<i class="fas ' + icono + '" aria-hidden="true"></i>';
      boton.addEventListener('click', function () { mover(paso); });
      lightbox.appendChild(boton);
      return boton;
    };

    var contadorFotos = document.createElement('p');
    contadorFotos.className = 'lightbox__contador';
    contadorFotos.setAttribute('aria-live', 'polite');
    lightbox.appendChild(contadorFotos);

    var flechaAnterior = crearFlecha('lightbox__nav--ant', 'Foto anterior', 'fa-arrow-left', -1);
    var flechaSiguiente = crearFlecha('lightbox__nav--sig', 'Foto siguiente', 'fa-arrow-right', 1);

    var pintar = function () {
      var disparador = serie[posicion];
      var titulo = disparador.getAttribute('data-titulo') || '';

      marcoLightbox.innerHTML = '';
      var img = document.createElement('img');
      img.src = disparador.getAttribute('data-imagen');
      img.alt = disparador.getAttribute('data-alt') || titulo;
      marcoLightbox.appendChild(img);

      if (pieLightbox) pieLightbox.textContent = titulo;

      var varias = serie.length > 1;
      flechaAnterior.hidden = !varias;
      flechaSiguiente.hidden = !varias;
      contadorFotos.hidden = !varias;
      contadorFotos.textContent = (posicion + 1) + ' / ' + serie.length;

      // La siguiente se descarga ya, para que el paso sea inmediato
      if (varias) {
        new Image().src = serie[(posicion + 1) % serie.length].getAttribute('data-imagen');
      }
    };

    var mover = function (paso) {
      if (serie.length < 2) return;
      posicion = (posicion + paso + serie.length) % serie.length;
      pintar();
    };

    var abrirFoto = function (disparador) {
      if (!disparador.getAttribute('data-imagen')) return;

      var galeria = disparador.closest('[data-galeria]');
      serie = galeria
        ? Array.prototype.slice.call(galeria.querySelectorAll('[data-imagen]'))
        : [disparador];
      posicion = Math.max(0, serie.indexOf(disparador));
      pintar();

      lightbox.hidden = false;
      document.body.classList.add('sin-scroll');
      foco.atrapar(lightbox);
      requestAnimationFrame(function () { lightbox.classList.add('visible'); });
      if (cerrarLightbox) cerrarLightbox.focus();
    };

    var cerrarFoto = function () {
      // El foco vuelve a la miniatura de la foto que se estaba viendo
      var volverA = serie[posicion];
      foco.soltar(lightbox);
      lightbox.classList.remove('visible');
      // Si hay un detalle abierto detrás, el scroll sigue bloqueado por él
      if (!detalle || detalle.hidden) document.body.classList.remove('sin-scroll');
      window.setTimeout(function () {
        lightbox.hidden = true;
        marcoLightbox.innerHTML = '';
        if (pieLightbox) pieLightbox.textContent = '';
      }, 300);
      if (volverA) volverA.focus();
      serie = [];
    };

    document.addEventListener('click', function (e) {
      var disparador = e.target.closest('[data-imagen]');
      if (!disparador) return;
      e.preventDefault();
      abrirFoto(disparador);
    });

    if (cerrarLightbox) cerrarLightbox.addEventListener('click', cerrarFoto);

    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) cerrarFoto();
    });

    // El visor está por encima del detalle: atiende él primero al teclado
    document.addEventListener('keydown', function (e) {
      if (lightbox.hidden) return;
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        cerrarFoto();
      } else if (e.key === 'ArrowRight') {
        mover(1);
      } else if (e.key === 'ArrowLeft') {
        mover(-1);
      }
    }, true);

    // Deslizar con el dedo
    var toqueX = null, toqueY = null;
    lightbox.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { toqueX = null; return; }
      toqueX = e.touches[0].clientX;
      toqueY = e.touches[0].clientY;
    }, { passive: true });
    lightbox.addEventListener('touchend', function (e) {
      if (toqueX === null) return;
      var dx = e.changedTouches[0].clientX - toqueX;
      var dy = e.changedTouches[0].clientY - toqueY;
      toqueX = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) mover(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  /* ---------- Animaciones de entrada ---------- */
  var reveladores = document.querySelectorAll('.revelar');

  if (reveladores.length) {
    if (animacionReducida || !('IntersectionObserver' in window)) {
      reveladores.forEach(function (el) { el.classList.add('visible'); });
    } else {
      var observador = new IntersectionObserver(function (entradas) {
        entradas.forEach(function (entrada) {
          if (entrada.isIntersecting) {
            entrada.target.classList.add('visible');
            observador.unobserve(entrada.target);
          }
        });
      }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

      reveladores.forEach(function (el) { observador.observe(el); });
    }
  }

  /* ---------- Año del pie ---------- */
  var anio = document.getElementById('anio');
  if (anio) anio.textContent = new Date().getFullYear();
})();
