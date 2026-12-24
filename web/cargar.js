// Elige qué tablero se muestra y carga sus datos antes que script.js.
// tableros.js (generado) lista los tableros disponibles; sin él solo existe data.js.
// Funciona con file://: usa etiquetas <script>, no fetch.
(function () {
  'use strict';

  const CLAVE = 'heimdallr:tablero';
  // El nombre del archivo se deriva del id validado; nunca se toma de la URL ni de los datos.
  const lista = (Array.isArray(window.HEIMDALLR_TABLEROS) ? window.HEIMDALLR_TABLEROS : [])
    .filter((t) => t && typeof t.titulo === 'string' && typeof t.id === 'string' && /^(?:[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(t.id));
  const existe = (id) => typeof id === 'string' && lista.some((t) => t.id === id);

  let guardado = null;
  try {
    guardado = localStorage.getItem(CLAVE);
  } catch (e) {
    /* almacenamiento no disponible */
  }
  const pedido = new URLSearchParams(location.search).get('tablero');
  const actual = existe(pedido) ? pedido : existe(guardado) ? guardado : lista.length ? lista[0].id : '';

  const selector = document.getElementById('selTablero');
  if (lista.length > 1) {
    for (const t of lista) {
      const o = document.createElement('option');
      o.value = t.id;
      o.textContent = t.titulo;
      selector.appendChild(o);
    }
    selector.value = actual;
    selector.hidden = false;
    selector.addEventListener('change', () => {
      try {
        localStorage.setItem(CLAVE, selector.value);
      } catch (e) {
        /* almacenamiento no disponible: basta con la URL */
      }
      // Cambia de tablero y descarta el sprint desplegado (#S1), que es del anterior.
      location.href = `${location.pathname}?tablero=${encodeURIComponent(selector.value)}`;
    });
  }

  for (const src of [actual ? `tableros/${actual}.js` : 'data.js', 'script.js']) {
    const s = document.createElement('script');
    s.src = src;
    s.async = false; // en orden: primero los datos
    document.body.appendChild(s);
  }
})();
