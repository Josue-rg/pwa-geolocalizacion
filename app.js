// ============================================================
// app.js — FLUJOS A (arranque/permiso), B (consulta),
// C (errores), D (zonas manuales) y E (registro del SW)
// Solo pinta la pantalla y conecta los botones.
// La lógica de ubicación está en geo-helper.js.
// Sin librerías y sin async/await.
// ============================================================

// A1. Las cinco tarjetas de la app; solo una se muestra a la vez.
var vistas = {
  permiso: document.getElementById('vista-permiso'),
  cargando: document.getElementById('vista-cargando'),
  resultado: document.getElementById('vista-resultado'),
  error: document.getElementById('vista-error'),
  zonas: document.getElementById('vista-zonas')
};

var badgePermiso = document.getElementById('permiso-badge');
var avisoPermiso = document.getElementById('aviso-permiso');

var btnPermitir = document.getElementById('btn-permitir');
var btnManual = document.getElementById('btn-manual');
var btnOtraVez = document.getElementById('btn-otra-vez');
var btnZonaResultado = document.getElementById('btn-zona-resultado');
var btnReintentar = document.getElementById('btn-reintentar');
var btnZonaError = document.getElementById('btn-zona-error');
var btnVolverZonas = document.getElementById('btn-volver-zonas');

var precisionBadge = document.getElementById('precision-badge');
var latTexto = document.getElementById('lat');
var lonTexto = document.getElementById('lon');
var margenTexto = document.getElementById('margen');
var enlaceMapa = document.getElementById('mapa');

var errorTitulo = document.getElementById('error-titulo');
var errorTexto = document.getElementById('error-texto');

var zoneGrid = document.getElementById('zone-grid');

var vistaPrevia = 'permiso';

// ------------------------------------------------------------
// Navegación entre tarjetas
// ------------------------------------------------------------
// A1. Navegación: oculta todas las tarjetas menos la pedida.
function mostrarVista(nombre) {
  Object.keys(vistas).forEach(function (clave) {
    vistas[clave].hidden = clave !== nombre;
  });
}

// D1. Guarda de qué tarjeta vienes para que "Volver" regrese ahí.
function abrirZonas(origen) {
  vistaPrevia = origen;
  mostrarVista('zonas');
}

// ------------------------------------------------------------
// Estado del permiso (no abre el diálogo nativo)
// ------------------------------------------------------------
// A4. Pinta badge, aviso y texto del botón según el permiso.
function actualizarBadge(estado) {
  if (estado === 'granted') {
    badgePermiso.textContent = 'Permiso concedido';
    badgePermiso.className = 'badge badge-ok';
    avisoPermiso.hidden = true;
    btnPermitir.textContent = 'Ver mi ubicación';
  } else if (estado === 'denied') {
    badgePermiso.textContent = 'Permiso bloqueado';
    badgePermiso.className = 'badge badge-bad';
    avisoPermiso.textContent = 'Permiso bloqueado. Desbloquéalo desde el candado o usa una zona.';
    avisoPermiso.hidden = false;
    btnPermitir.textContent = 'Volver a intentar';
  } else if (estado === 'prompt') {
    badgePermiso.textContent = 'Permiso pendiente';
    badgePermiso.className = 'badge badge-warn';
    avisoPermiso.hidden = true;
    btnPermitir.textContent = 'Permitir ubicación';
  } else if (estado === 'sin-soporte') {
    badgePermiso.textContent = 'Sin geolocalización';
    badgePermiso.className = 'badge badge-bad';
    avisoPermiso.textContent = 'Sin geolocalización. Usa una zona manual.';
    avisoPermiso.hidden = false;
    btnPermitir.disabled = true;
  } else {
    badgePermiso.textContent = 'Permiso desconocido';
    badgePermiso.className = 'badge';
    avisoPermiso.hidden = true;
    btnPermitir.textContent = 'Permitir ubicación';
  }
}

// A3. Consulta el estado del permiso SIN abrir el diálogo nativo.
function refrescarPermiso() {
  return GeoHelper.consultarPermiso().then(actualizarBadge);
}

// ------------------------------------------------------------
// Petición de ubicación (siempre desde un clic del usuario)
// ------------------------------------------------------------
// B3. Muestra "cargando" y delega la consulta a GeoHelper.
function pedirUbicacion(altaPrecision) {
  mostrarVista('cargando');

  GeoHelper.obtenerUbicacion({
    altaPrecision: altaPrecision !== false,
    timeout: 10000
  })
    .then(function (datos) {
      // B8. Éxito: se pinta el resultado y se refresca el badge.
      pintarResultado(datos);
      mostrarVista('resultado');
      refrescarPermiso();
    })
    .catch(function (error) {
      // C2. Error: se pinta la tarjeta con la salida disponible.
      pintarError(error);
      mostrarVista('error');
      refrescarPermiso();
    });
}

// ------------------------------------------------------------
// Resultado
// ------------------------------------------------------------
// B8. Pinta precisión, coordenadas, margen y enlace al mapa.
function pintarResultado(datos) {
  precisionBadge.className = 'status ' + datos.precision.clase;
  precisionBadge.textContent = datos.precision.texto;

  latTexto.textContent = Number(datos.lat).toFixed(5);
  lonTexto.textContent = Number(datos.lon).toFixed(5);

  if (typeof datos.accuracy === 'number' && isFinite(datos.accuracy)) {
    margenTexto.textContent = '±' + Math.round(datos.accuracy) + ' m';
  } else {
    margenTexto.textContent = '—';
  }

  enlaceMapa.href = urlMapa(datos.lat, datos.lon);
}

// B8. Arma el enlace a OpenStreetMap con las coordenadas.
function urlMapa(lat, lon) {
  var la = Number(lat).toFixed(6);
  var lo = Number(lon).toFixed(6);

  return 'https://www.openstreetmap.org/?mlat=' + la + '&mlon=' + lo +
    '#map=16/' + la + '/' + lo;
}

// ------------------------------------------------------------
// Errores: cada uno explica qué pasó y ofrece una salida
// ------------------------------------------------------------
// C2. Traduce el código del error a título, texto y botones.
function pintarError(error) {
  var titulos = {
    PERMISO: 'Permiso bloqueado',
    TIMEOUT: 'Tardó demasiado',
    SIN_SENAL: 'Sin señal',
    SIN_SOPORTE: 'Sin geolocalización',
    DESCONOCIDO: 'Algo salió mal'
  };

  errorTitulo.textContent = titulos[error.codigo] || titulos.DESCONOCIDO;

  if (error.codigo === 'PERMISO') {
    errorTexto.textContent = 'Bloqueaste el permiso. Desbloquéalo desde el candado o usa una zona.';
  } else if (error.codigo === 'TIMEOUT') {
    errorTexto.textContent = 'El navegador tardó demasiado. Prueba sin GPS o usa una zona.';
  } else if (error.codigo === 'SIN_SENAL') {
    errorTexto.textContent = 'No se encontró señal. Prueba sin GPS o usa una zona.';
  } else if (error.codigo === 'SIN_SOPORTE') {
    errorTexto.textContent = 'Este navegador no tiene geolocalización. Usa una zona.';
  } else {
    errorTexto.textContent = error.message + ' Prueba otra vez.';
  }

  var sinReintento = error.codigo === 'PERMISO' || error.codigo === 'SIN_SOPORTE';

  btnReintentar.hidden = sinReintento;
  btnReintentar.textContent = error.codigo === 'TIMEOUT'
    ? 'Reintentar sin GPS'
    : 'Reintentar sin alta precisión';

  btnZonaError.className = sinReintento ? 'btn btn-primary' : 'btn btn-secondary';
}

// ------------------------------------------------------------
// Plan B: zonas manuales
// ------------------------------------------------------------
// D2. Crea un botón por zona. Se ejecuta una sola vez al iniciar.
function cargarZonas() {
  GeoHelper.zonas().forEach(function (zona) {
    var boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'zone-btn';

    var nombre = document.createElement('strong');
    nombre.textContent = zona.nombre;

    var detalle = document.createElement('span');
    detalle.textContent = 'Zona de ejemplo';

    boton.appendChild(nombre);
    boton.appendChild(detalle);

    // D3. Cada botón elige su zona y salta al resultado.
    boton.addEventListener('click', function () {
      usarZona(zona.id);
    });

    zoneGrid.appendChild(boton);
  });
}

// D3. Busca la zona y la pinta como un resultado más (sin GPS).
function usarZona(id) {
  var zona = GeoHelper.buscarZona(id);

  if (!zona) {
    return;
  }

  // D4. Resultado manual: sin margen real y con precisión "manual".
  pintarResultado({
    lat: zona.lat,
    lon: zona.lon,
    accuracy: null,
    origen: 'manual',
    precision: {
      nivel: 'manual',
      texto: 'Zona manual (sin GPS)',
      clase: 'geo-manual',
      detalle: 'Elegiste “' + zona.nombre + '”. Son coordenadas de ejemplo, ' +
        'no una medición del dispositivo.'
    }
  });

  mostrarVista('resultado');
}

// ------------------------------------------------------------
// Eventos
// ------------------------------------------------------------
// A2 / B1. Aquí se enganchan todos los botones de la interfaz.
function conectarEventos() {
  // B1. Único botón que dispara la consulta real (clic del usuario).
  btnPermitir.addEventListener('click', function () {
    pedirUbicacion(true);
  });

  // D1. Plan B desde la tarjeta de permiso.
  btnManual.addEventListener('click', function () {
    abrirZonas('permiso');
  });

  // B8. "Actualizar" repite la consulta con GPS.
  btnOtraVez.addEventListener('click', function () {
    pedirUbicacion(true);
  });

  // D1. Plan B desde el resultado.
  btnZonaResultado.addEventListener('click', function () {
    abrirZonas('resultado');
  });

  // C3. Reintento sin GPS (enableHighAccuracy: false).
  btnReintentar.addEventListener('click', function () {
    pedirUbicacion(false);
  });

  // D1. Plan B desde el error.
  btnZonaError.addEventListener('click', function () {
    abrirZonas('error');
  });

  // D4. Vuelve a la tarjeta de donde se abrió el selector.
  btnVolverZonas.addEventListener('click', function () {
    mostrarVista(vistaPrevia);
  });
}

// ------------------------------------------------------------
// Service Worker (la PWA funciona offline)
// ------------------------------------------------------------
// E1-E3. Registra el SW que cachea el shell (ver sw.js).
function registrarSW() {
  if (!('serviceWorker' in navigator)) {
    return;
  }

  window.addEventListener('load', function () {
    navigator.serviceWorker
      .register('./sw.js')
      .then(function () {
        console.log('Service Worker registrado.');
      })
      .catch(function (error) {
        console.warn('No se pudo registrar el Service Worker:', error);
      });
  });
}

// ------------------------------------------------------------
// Arranque
// ------------------------------------------------------------
// A2. Arranque: zonas, botones, estado del permiso y SW.
function iniciar() {
  cargarZonas();
  conectarEventos();

  if (!GeoHelper.soportado()) {
    // A4. Sin soporte no se puede pedir: se ofrece el plan B manual.
    actualizarBadge('sin-soporte');
    registrarSW();
    return;
  }

  refrescarPermiso();
  registrarSW();
}

iniciar();
