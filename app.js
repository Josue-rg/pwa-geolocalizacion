// ============================================================
// app.js
// Solo pinta la pantalla y conecta los botones.
// La lógica de ubicación está en geo-helper.js.
// Sin librerías y sin async/await.
// ============================================================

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
var resultadoTitulo = document.getElementById('resultado-titulo');
var coordsTexto = document.getElementById('coords');
var margenTexto = document.getElementById('margen');
var explicacionTexto = document.getElementById('explicacion');
var enlaceMapa = document.getElementById('mapa');

var errorTitulo = document.getElementById('error-titulo');
var errorTexto = document.getElementById('error-texto');

var zoneGrid = document.getElementById('zone-grid');

var vistaPrevia = 'permiso';

// ------------------------------------------------------------
// Navegación entre tarjetas
// ------------------------------------------------------------
function mostrarVista(nombre) {
  Object.keys(vistas).forEach(function (clave) {
    vistas[clave].hidden = clave !== nombre;
  });
}

function abrirZonas(origen) {
  vistaPrevia = origen;
  mostrarVista('zonas');
}

// ------------------------------------------------------------
// Estado del permiso (no abre el diálogo nativo)
// ------------------------------------------------------------
function actualizarBadge(estado) {
  if (estado === 'granted') {
    badgePermiso.textContent = 'Permiso concedido';
    badgePermiso.className = 'badge badge-ok';
    avisoPermiso.hidden = true;
    btnPermitir.textContent = 'Ver mi ubicación';
  } else if (estado === 'denied') {
    badgePermiso.textContent = 'Permiso bloqueado';
    badgePermiso.className = 'badge badge-bad';
    avisoPermiso.textContent = 'El navegador ya tiene bloqueado el permiso para este sitio. ' +
      'Puedes desbloquearlo desde el candado de la barra de direcciones o seguir con una zona manual.';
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
    avisoPermiso.textContent = 'Este navegador no tiene geolocalización. Puedes elegir una zona manual.';
    avisoPermiso.hidden = false;
    btnPermitir.disabled = true;
  } else {
    badgePermiso.textContent = 'Permiso desconocido';
    badgePermiso.className = 'badge';
    avisoPermiso.hidden = true;
    btnPermitir.textContent = 'Permitir ubicación';
  }
}

function refrescarPermiso() {
  return GeoHelper.consultarPermiso().then(actualizarBadge);
}

// ------------------------------------------------------------
// Petición de ubicación (siempre desde un clic del usuario)
// ------------------------------------------------------------
function pedirUbicacion(altaPrecision) {
  mostrarVista('cargando');

  GeoHelper.obtenerUbicacion({
    altaPrecision: altaPrecision !== false,
    timeout: 10000
  })
    .then(function (datos) {
      pintarResultado(datos);
      mostrarVista('resultado');
      refrescarPermiso();
    })
    .catch(function (error) {
      pintarError(error);
      mostrarVista('error');
      refrescarPermiso();
    });
}

// ------------------------------------------------------------
// Resultado
// ------------------------------------------------------------
function pintarResultado(datos) {
  var esManual = datos.origen === 'manual';

  precisionBadge.className = 'badge ' + datos.precision.clase;
  precisionBadge.textContent = datos.precision.texto;

  resultadoTitulo.textContent = esManual
    ? 'Zona elegida a mano'
    : 'Esto es lo que ve el navegador';

  coordsTexto.textContent = 'Lat ' + Number(datos.lat).toFixed(5) +
    ' · Lon ' + Number(datos.lon).toFixed(5);

  if (typeof datos.accuracy === 'number' && isFinite(datos.accuracy)) {
    margenTexto.textContent = 'Margen de error: ±' + Math.round(datos.accuracy) + ' m';
  } else {
    margenTexto.textContent = 'Margen de error: no aplica (zona manual)';
  }

  explicacionTexto.textContent = datos.precision.detalle;
  enlaceMapa.href = urlMapa(datos.lat, datos.lon);
}

function urlMapa(lat, lon) {
  var la = Number(lat).toFixed(6);
  var lo = Number(lon).toFixed(6);

  return 'https://www.openstreetmap.org/?mlat=' + la + '&mlon=' + lo +
    '#map=16/' + la + '/' + lo;
}

// ------------------------------------------------------------
// Errores: cada uno explica qué pasó y ofrece una salida
// ------------------------------------------------------------
function pintarError(error) {
  var titulos = {
    PERMISO: 'El permiso está bloqueado',
    TIMEOUT: 'El navegador tardó demasiado',
    SIN_SENAL: 'No pudimos calcular tu posición',
    SIN_SOPORTE: 'Este navegador no tiene GPS',
    DESCONOCIDO: 'Algo salió mal'
  };

  errorTitulo.textContent = titulos[error.codigo] || titulos.DESCONOCIDO;

  if (error.codigo === 'PERMISO') {
    errorTexto.textContent = 'No nos diste acceso a la ubicación. Puedes desbloquearlo ' +
      'desde el candado de la barra de direcciones o seguir con una zona manual. ' +
      'En iPhone revisa Ajustes > Safari > Ubicación: la PWA instalada tiene su propio permiso.';
  } else if (error.codigo === 'TIMEOUT') {
    errorTexto.textContent = 'El navegador no respondió a tiempo. Es común en laptops sin GPS. ' +
      'Reintenta sin exigir alta precisión o elige una zona.';
  } else if (error.codigo === 'SIN_SENAL') {
    errorTexto.textContent = 'El navegador no encontró ninguna fuente de ubicación. ' +
      'Reintenta sin GPS o elige una zona.';
  } else if (error.codigo === 'SIN_SOPORTE') {
    errorTexto.textContent = 'Este navegador no tiene geolocalización. ' +
      'Puedes seguir con una zona manual.';
  } else {
    errorTexto.textContent = error.message + ' Puedes reintentar o elegir una zona.';
  }

  var sinReintento = error.codigo === 'PERMISO' || error.codigo === 'SIN_SOPORTE';

  btnReintentar.hidden = sinReintento;
  btnReintentar.textContent = error.codigo === 'TIMEOUT'
    ? 'Reintentar sin GPS'
    : 'Reintentar sin alta precisión';

  btnZonaError.className = sinReintento ? 'btn btn-primary' : 'btn btn-ghost';
}

// ------------------------------------------------------------
// Plan B: zonas manuales
// ------------------------------------------------------------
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

    boton.addEventListener('click', function () {
      usarZona(zona.id);
    });

    zoneGrid.appendChild(boton);
  });
}

function usarZona(id) {
  var zona = GeoHelper.buscarZona(id);

  if (!zona) {
    return;
  }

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
function conectarEventos() {
  btnPermitir.addEventListener('click', function () {
    pedirUbicacion(true);
  });

  btnManual.addEventListener('click', function () {
    abrirZonas('permiso');
  });

  btnOtraVez.addEventListener('click', function () {
    pedirUbicacion(true);
  });

  btnZonaResultado.addEventListener('click', function () {
    abrirZonas('resultado');
  });

  btnReintentar.addEventListener('click', function () {
    pedirUbicacion(false);
  });

  btnZonaError.addEventListener('click', function () {
    abrirZonas('error');
  });

  btnVolverZonas.addEventListener('click', function () {
    mostrarVista(vistaPrevia);
  });
}

// ------------------------------------------------------------
// Service Worker (la PWA funciona offline)
// ------------------------------------------------------------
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
function iniciar() {
  cargarZonas();
  conectarEventos();

  if (!GeoHelper.soportado()) {
    actualizarBadge('sin-soporte');
    registrarSW();
    return;
  }

  refrescarPermiso();
  registrarSW();
}

iniciar();
