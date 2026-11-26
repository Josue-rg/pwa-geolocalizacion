// ============================================================
// geo-helper.js
// Toda la lógica de ubicación vive aquí.
// No toca el DOM: devuelve promesas y datos listos para pintar.
// Sin librerías y sin async/await: solo new Promise + .then/.catch.
// ============================================================

var GeoHelper = (function () {
  // Plan B: coordenadas de ejemplo (Cuernavaca, Morelos).
  // No son una medición real: sirven para que la app siga funcionando
  // cuando no hay permiso, no hay GPS o el navegador tarda demasiado.
  var ZONAS = [
    { id: 'centro', nombre: 'Centro', lat: 18.9242, lon: -99.2216 },
    { id: 'norte', nombre: 'Norte', lat: 18.9500, lon: -99.2300 },
    { id: 'sur', nombre: 'Sur', lat: 18.8900, lon: -99.2200 },
    { id: 'oriente', nombre: 'Oriente', lat: 18.9250, lon: -99.1900 },
    { id: 'poniente', nombre: 'Poniente', lat: 18.9250, lon: -99.2500 }
  ];

  // ¿El navegador tiene geolocalización?
  function soportado() {
    return 'geolocation' in navigator;
  }

  // Consulta el estado del permiso SIN abrir el diálogo nativo.
  // Devuelve: 'granted', 'prompt', 'denied' o 'desconocido'.
  // Safari antiguo no tiene navigator.permissions: por eso el catch.
  function consultarPermiso() {
    if (!navigator.permissions || typeof navigator.permissions.query !== 'function') {
      return Promise.resolve('desconocido');
    }

    try {
      return navigator.permissions
        .query({ name: 'geolocation' })
        .then(function (estado) {
          return estado.state;
        })
        .catch(function () {
          return 'desconocido';
        });
    } catch (error) {
      // Algunos navegadores lanzan el error de forma síncrona.
      return Promise.resolve('desconocido');
    }
  }

  // Envuelve getCurrentPosition() en una promesa reutilizable.
  // opciones: { altaPrecision: true/false, timeout: ms, maximumAge: ms }
  // Devuelve: { lat, lon, accuracy, precision, momento, origen }
  function obtenerUbicacion(opciones) {
    var config = opciones || {};
    var altaPrecision = config.altaPrecision !== false;

    return new Promise(function (resolver, rechazar) {
      if (!soportado()) {
        rechazar(crearError('SIN_SOPORTE', 'Este navegador no tiene geolocalización.'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        function (posicion) {
          var coords = posicion.coords;

          resolver({
            lat: coords.latitude,
            lon: coords.longitude,
            accuracy: coords.accuracy,
            precision: clasificarPrecision(coords.accuracy),
            momento: posicion.timestamp,
            origen: 'dispositivo'
          });
        },
        function (errorNativo) {
          rechazar(normalizarError(errorNativo));
        },
        {
          enableHighAccuracy: altaPrecision,
          timeout: config.timeout || 10000,
          maximumAge: config.maximumAge || 0
        }
      );
    });
  }

  // Traduce coords.accuracy (metros) a algo que se entienda en pantalla.
  //   <= 50 m  -> GPS de alta precisión
  //   <= 500 m -> Wi-Fi / antenas
  //   > 500 m  -> dirección IP (muy aproximada)
  function clasificarPrecision(metros) {
    var margen = Number(metros);

    if (metros === null || metros === undefined || !isFinite(margen)) {
      margen = 99999;
    }

    if (margen <= 50) {
      return {
        nivel: 'alta',
        texto: 'GPS de alta precisión',
        clase: 'geo-alta',
        detalle: 'Margen de ±' + Math.round(margen) + ' m. Lo calculó el GPS del dispositivo.'
      };
    }

    if (margen <= 500) {
      return {
        nivel: 'media',
        texto: 'Ubicación aproximada (Wi-Fi)',
        clase: 'geo-media',
        detalle: 'Margen de ±' + Math.round(margen) + ' m. Se apoyó en Wi-Fi o antenas de telefonía.'
      };
    }

    return {
      nivel: 'baja',
      texto: 'Ubicación muy aproximada (IP)',
      clase: 'geo-baja',
      detalle: 'Margen de ±' + Math.round(margen) + ' m. Sin GPS, calculada por la dirección IP.'
    };
  }

  // Traduce los códigos del navegador a errores que la interfaz entiende.
  function normalizarError(errorNativo) {
    var tabla = {
      1: { codigo: 'PERMISO', mensaje: 'No diste permiso o el navegador lo bloqueó.' },
      2: { codigo: 'SIN_SENAL', mensaje: 'No se pudo calcular la posición.' },
      3: { codigo: 'TIMEOUT', mensaje: 'El navegador tardó demasiado en responder.' }
    };
    var base = tabla[errorNativo.code];

    if (!base) {
      base = {
        codigo: 'DESCONOCIDO',
        mensaje: errorNativo.message || 'Falló la ubicación.'
      };
    }

    return crearError(base.codigo, base.mensaje, errorNativo.code);
  }

  function crearError(codigo, mensaje, codigoNativo) {
    var error = new Error(mensaje);
    error.codigo = codigo;

    if (codigoNativo !== undefined) {
      error.codigoNativo = codigoNativo;
    }

    return error;
  }

  // Copia de las zonas para el selector manual.
  function zonas() {
    return ZONAS.map(function (zona) {
      return { id: zona.id, nombre: zona.nombre, lat: zona.lat, lon: zona.lon };
    });
  }

  function buscarZona(id) {
    var encontrada = null;

    ZONAS.forEach(function (zona) {
      if (zona.id === id) {
        encontrada = zona;
      }
    });

    if (!encontrada) {
      return null;
    }

    return {
      id: encontrada.id,
      nombre: encontrada.nombre,
      lat: encontrada.lat,
      lon: encontrada.lon
    };
  }

  return {
    soportado: soportado,
    consultarPermiso: consultarPermiso,
    obtenerUbicacion: obtenerUbicacion,
    clasificarPrecision: clasificarPrecision,
    zonas: zonas,
    buscarZona: buscarZona
  };
})();
