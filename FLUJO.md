# GUÍA PARA ESTUDIAR — Mi Ubicación (PWA)

> Esta guía es para ti, no para GitHub. Está pensada para leerla en voz alta y
> defenderla con tus palabras.
>
> En el código cada comentario empieza con el paso que aparece aquí:
> **A** = arranque y permiso, **B** = consulta de ubicación, **C** = errores,
> **D** = zonas manuales, **E** = cache offline.

---

## 0. La idea en dos frases

> La app pide la ubicación **solo cuando el usuario pulsa un botón**, y antes de
> eso le explica qué va a pasar (pre-permiso).
>
> Si el GPS falla, no hay permiso o el navegador tarda, la app **no se queda
> trabada**: explica el error y ofrece dos salidas: reintentar sin GPS o elegir
> una zona de ejemplo.

Todo lo de ubicación vive en `geo-helper.js`. `app.js` solo pinta y conecta
botones. `sw.js` guarda los archivos para que abra sin internet.

---

## 1. Los cinco flujos de un vistazo

| Flujo | Qué resuelve | Dónde vive |
| --- | --- | --- |
| **A · Arranque y permiso** | Saber si hay geolocalización y en qué estado está el permiso, sin abrir el diálogo | `app.js` + `geo-helper.js` |
| **B · Consulta** | Pedir la posición y mostrar coordenadas + precisión | `app.js` + `geo-helper.js` |
| **C · Errores** | Traducir el fallo y ofrecer una salida | `app.js` + `geo-helper.js` |
| **D · Zonas manuales** | Plan B cuando no hay GPS, permiso o señal | `app.js` + `geo-helper.js` |
| **E · Cache offline** | Que la app abra sin red | `sw.js` |

Regla de oro:

> **La lógica no toca la pantalla. La pantalla no calcula ubicaciones. El
> navegador hace la medición y el usuario decide si la comparte.**

---

## 2. El mapa general

```
[Arranque]  (A2)
    │
    ├─ ¿hay geolocalización? ── no ──► badge "sin soporte" + zonas (A4)
    │
    └─ sí
        ▼
  consultarPermiso()  (A3)      ← NO abre el diálogo
        ▼
  badge: concedido / pendiente / bloqueado (A4)
        │
        ▼
  Tarjeta de pre-permiso (B1)
    ├─ "Permitir ubicación" (B2)
    │        ▼
    │   [Buscando…] (B3)
    │        ▼
    │   obtenerUbicación() (B4/B5)
    │     ├─ ok ──► precisión (B7) ──► resultado (B8)
    │     └─ error ──► tarjeta de error (C1/C2)
    │                     ├─ Reintentar sin GPS (C3)
    │                     └─ Elegir zona (D1)
    │
    └─ "Usar zona manual" (D1)
             ▼
        [Zonas] (D2) ── elegir ──► resultado manual (D3/D4)
```

---

## 3. Quién es quién (en una línea cada uno)

- **`index.html`** → las cinco tarjetas: permiso, cargando, resultado, error y
  zonas. Solo una se ve a la vez.
- **`app.js`** → el pintor y el traductor de clics: muestra tarjetas, pinta
  datos y conecta botones.
- **`geo-helper.js`** → el técnico: soporte, permiso, `getCurrentPosition`,
  precisión, errores y zonas. **No toca el DOM.**
- **`sw.js`** → el cache del shell (flujo E).
- **`manifest.json`** → identidad de la PWA.
- **`styles.css`** → solo presentación.

> Separar `geo-helper.js` de `app.js` es lo que hace el proyecto fácil de
> explicar: uno **obtiene** los datos, el otro **los pinta**.

---

## 4. FLUJO A — Arranque y permiso

**A1 · `index.html`**
Existen las cinco tarjetas, pero cuatro están con `hidden`. La visible es la de
pre-permiso. El badge dice "Consultando…".

**A2 · `app.js` → `iniciar()`**
Al cargar la página:

1. `cargarZonas()` crea los botones del plan B (flujo D).
2. `conectarEventos()` engancha todos los botones.
3. Si **no** hay geolocalización → `actualizarBadge('sin-soporte')` y termina
   (las zonas siguen disponibles).
4. Si hay → `refrescarPermiso()` y luego registra el SW (flujo E).

**A3 · `app.js` → `refrescarPermiso()` → `GeoHelper.consultarPermiso()`**
Pregunta el estado del permiso con la **Permissions API**:

```js
navigator.permissions.query({ name: 'geolocation' })
```

Devuelve `'granted'`, `'prompt'`, `'denied'` o `'desconocido'`.
**No abre el diálogo nativo**, solo informa.
Si el navegador no tiene `permissions` (Safari viejo) o lanza error, devuelve
`'desconocido'`.

**A4 · `app.js` → `actualizarBadge(estado)`**
Pinta el badge y ajusta la tarjeta:

- `granted` → "Permiso concedido" (verde) y el botón dice "Ver mi ubicación".
- `prompt` → "Permiso pendiente" (amarillo).
- `denied` → "Permiso bloqueado" (rojo) + aviso para desbloquear o usar zona.
- `sin-soporte` → badge rojo y **deshabilita** el botón de pedir ubicación.
- otro → "Permiso desconocido".

> **Para decir en la defensa:** "Al abrir, la app solo consulta el permiso; no
> lo pide. El diálogo del navegador aparece únicamente cuando el usuario pulsa
> el botón."

---

## 5. FLUJO B — Pedir la ubicación (camino feliz)

**B1 · `index.html` → botón "Permitir ubicación"**
Está en la tarjeta de pre-permiso, que explica: "Solo se muestra aquí. No se
guarda."

**B2 · `app.js` → click del botón**
Es el **único punto de entrada** a la consulta real. Llama a
`pedirUbicacion(true)` (con alta precisión).

> En iPhone esto es obligatorio: Safari ignora las solicitudes de ubicación
> que no vengan de un clic real del usuario.

**B3 · `app.js` → `pedirUbicacion(true)`**
Muestra la tarjeta "Buscando…" y llama a:

```js
GeoHelper.obtenerUbicacion({ altaPrecision: true, timeout: 10000 })
```

**B4 · `geo-helper.js` → `obtenerUbicacion()`**
Envuelve `getCurrentPosition()` en una **promesa** para poder usar
`.then()` y `.catch()`. Antes revisa si hay soporte; si no, rechaza con
`SIN_SOPORTE`.

**B5 · `geo-helper.js` → `getCurrentPosition()`**
Aquí el navegador hace dos cosas:

1. Pide el **permiso nativo** (si es la primera vez).
2. Calcula la posición con GPS, Wi-Fi, antenas o IP.

Opciones que se pasan:

- `enableHighAccuracy: true` → intenta GPS.
- `timeout: 10000` → máximo 10 segundos.
- `maximumAge: 0` → no aceptar una posición vieja.

**B6 · `geo-helper.js` → callback de éxito**
Arma un objeto listo para pintar:

```js
{ lat, lon, accuracy, precision, momento, origen: 'dispositivo' }
```

**B7 · `geo-helper.js` → `clasificarPrecision(accuracy)`**
Convierte el margen en metros a una etiqueta:

- **≤ 50 m** → "GPS de alta precisión".
- **≤ 500 m** → "Aproximada (Wi-Fi)".
- **> 500 m** → "Muy aproximada (IP)".

**B8 · `app.js` → `pintarResultado(datos)`**
Pinta el badge de precisión, la latitud, la longitud, el margen (`±X m`) y un
enlace a **OpenStreetMap** con esas coordenadas. Luego muestra la tarjeta de
resultado y refresca el badge del permiso.

> **Para decir en la defensa:** "La precisión no la invento yo: el navegador me
> da `coords.accuracy` en metros y yo la clasifico en tres niveles para que se
> entienda."

---

## 6. FLUJO C — Cuando algo falla

**C1 · `geo-helper.js` → `normalizarError()`**
El navegador entrega códigos numéricos. Se traducen a códigos propios:

| Código nativo | Código propio | Significa |
| --- | --- | --- |
| `1` | `PERMISO` | El usuario dijo no o el navegador lo bloqueó |
| `2` | `SIN_SENAL` | No se pudo calcular la posición |
| `3` | `TIMEOUT` | Tardó demasiado |
| otro | `DESCONOCIDO` | Cualquier otro fallo |

**C2 · `app.js` → `pintarError(error)`**
Muestra la tarjeta de error con:

- un **título** según el código ("Permiso bloqueado", "Tardó demasiado"...),
- un **texto** que explica qué pasó,
- y las salidas disponibles.

Detalle importante:

- `PERMISO` y `SIN_SOPORTE` **ocultan** el botón de reintentar (no serviría).
- `TIMEOUT` cambia el botón a "Reintentar sin GPS".
- En los demás casos el botón dice "Reintentar sin alta precisión".
- Si no hay reintento, el botón de zona pasa a ser el principal.

**C3 · `app.js` → "Reintentar"**
Vuelve a llamar a `pedirUbicacion(false)`.
Eso pone `enableHighAccuracy: false`: el navegador usa Wi-Fi, antenas o IP y
suele responder donde el GPS se colgó.

> **Para decir en la defensa:** "No muestro un error genérico: cada código
> tiene su explicación y su salida. Si el permiso está bloqueado, reintentar no
> sirve, así que solo ofrezco zonas."

---

## 7. FLUJO D — Zonas manuales (plan B)

**D1 · Botones que abren el selector**
Hay tres entradas:

- "Usar zona manual" (tarjeta de permiso).
- "Cambiar zona" (tarjeta de resultado).
- "Elegir zona" (tarjeta de error).

Todas llaman a `abrirZonas(origen)`, que **guarda de dónde vienes** en
`vistaPrevia` y muestra la tarjeta de zonas.

**D2 · `app.js` → `cargarZonas()`**
Se ejecuta una sola vez al iniciar. Pide las zonas a `GeoHelper.zonas()` y crea
un botón por cada una.

**D3 · `app.js` → `usarZona(id)`**
Busca la zona con `GeoHelper.buscarZona(id)` y arma un resultado "como si"
fuera una medición:

- `accuracy: null` → el margen se muestra como "—".
- `precision.clase: 'geo-manual'` y texto "Zona manual (sin GPS)".
- El detalle aclara que son **coordenadas de ejemplo**, no una medición real.

**D4 · `app.js` → `mostrarVista('resultado')`**
Se pinta el resultado manual. El enlace al mapa también funciona, porque las
zonas tienen latitud y longitud de ejemplo.

El botón **"← Volver"** usa `vistaPrevia` para regresar a la tarjeta de donde
abriste el selector.

> **Para decir en la defensa:** "El plan B no finge que hay GPS: dice
> claramente que son coordenadas de ejemplo y que el margen no aplica."

---

## 8. FLUJO E — Cache offline (E1, E2, E3 en sw.js)

**E1 · `install`**
Abre el cache `ubicacion-v7` y guarda el **shell**: `index.html`, `styles.css`,
`geo-helper.js`, `app.js`, `manifest.json` e iconos.
Luego `skipWaiting()` para activarse de inmediato.

**E2 · `activate`**
Borra todos los caches que no se llamen como el actual (`ubicacion-v7`).
Luego `clients.claim()` para tomar el control de las pestañas abiertas.

**E3 · `fetch`**
Solo para **GET**. Estrategia **cache-first**:

1. Si el archivo está en cache → responde de ahí (funciona sin red).
2. Si no → va a la red.
3. Si la respuesta es `200` y de tipo `basic` (mismo origen), guarda una copia
   con `clone()`.
4. Si la red falla y era una **navegación**, devuelve `./index.html` del cache.
5. Si no, `Response.error()`.

> El nombre del cache es la **versión**. Si cambias archivos del shell y no
> subes el número, el navegador puede seguir mostrando los viejos.

---

## 9. Conceptos que tienes que dominar

**Pre-permiso**
La tarjeta que explica antes de pedir. No es un permiso técnico: es UX. El
permiso real lo pide el navegador en `getCurrentPosition()`.

**Gesto del usuario**
Safari/iOS exige que la solicitud nazca de un clic. Por eso no se llama a
`getCurrentPosition()` al cargar la página.

**`permissions.query`**
Sirve para **consultar** el estado del permiso sin abrir el diálogo. No todos
los navegadores la soportan; por eso existe el estado "desconocido".

**`coords.accuracy`**
Es el margen de error en metros. No es "qué tan buena es la señal", es
"cuánto puede estar equivocada la posición". Se clasifica en 50 m / 500 m.

**Códigos de error**
El navegador usa 1, 2 y 3. La app los traduce a `PERMISO`, `SIN_SENAL` y
`TIMEOUT` para que la interfaz no tenga que saber números.

**Contexto seguro**
La geolocalización y el service worker solo funcionan en **HTTPS** o
`localhost`. Con `file://` el navegador los bloquea.

**Separación de responsabilidades**
`geo-helper.js` obtiene datos y no toca el DOM. `app.js` pinta y no calcula.
Eso hace el código fácil de probar y de explicar.

---

## 10. Preguntas rápidas (con respuesta corta)

**¿La app pide la ubicación al abrir?**
No. Solo consulta el estado del permiso. El diálogo nativo aparece al pulsar
"Permitir ubicación".

**¿Por qué hay una tarjeta antes del permiso?**
Para que el usuario entienda que la ubicación solo se muestra y no se guarda.
Además, en iPhone la solicitud necesita un clic real.

**¿Por qué se usa `new Promise` y no `async/await`?**
Porque es una regla de la práctica: todo con promesas y `.then()`/`.catch()`.

**¿Qué pasa si el usuario niega el permiso?**
El callback de error devuelve código 1 → `PERMISO`. La app muestra la tarjeta
de error y ofrece el selector de zona (reintentar no sirve).

**¿Qué significa "Reintentar sin GPS"?**
Repetir la consulta con `enableHighAccuracy: false`, para que el navegador use
Wi-Fi, antenas o IP y no se quede esperando al GPS.

**¿Por qué el margen se ve como "—" en las zonas?**
Porque una zona manual no tiene `accuracy`; es una coordenada de ejemplo, no
una medición.

**¿Se guarda la ubicación en algún lado?**
No. Solo se muestra en pantalla y se arma un enlace a OpenStreetMap. No hay
base de datos ni envío a un servidor.

**¿La app funciona sin internet?**
El shell sí, gracias al cache del service worker. La ubicación puede fallar o
ser menos precisa sin red (sobre todo si depende de Wi-Fi/IP), y el mapa sí
necesita conexión.

**¿Por qué el service worker está en un archivo aparte?**
Porque corre en segundo plano, sin DOM, y su único trabajo es el cache (flujo
E). Mezclarlo con la ubicación complicaría la defensa.

**¿Qué pasa si no hay geolocalización?**
Al iniciar se detecta, se deshabilita el botón de pedir y se deja disponible el
selector de zonas.

---

## 11. Chuleta final (lo que hay que recordar)

**A · Arranque**
1. Hay 5 tarjetas y solo una visible.
2. `iniciar()` carga zonas, conecta botones, revisa soporte y registra el SW.
3. `permissions.query` consulta el permiso **sin** abrir el diálogo.
4. El badge se pinta según `granted / prompt / denied / sin soporte`.

**B · Consulta**
1. Clic en "Permitir ubicación" = único disparador.
2. Se muestra "Buscando…".
3. `getCurrentPosition` pide permiso y mide.
4. Éxito → `lat`, `lon`, `accuracy`.
5. `accuracy` → alta (≤50 m), media (≤500 m), baja (>500 m).
6. Se pinta resultado + enlace al mapa.

**C · Errores**
1. 1 = PERMISO, 2 = SIN_SENAL, 3 = TIMEOUT.
2. Cada uno tiene título, texto y salida.
3. Reintentar → sin alta precisión.
4. Permiso bloqueado o sin soporte → solo zonas.

**D · Plan B**
1. Zonas de ejemplo (Cuernavaca).
2. `abrirZonas(origen)` recuerda de dónde vienes.
3. `usarZona` pinta un resultado "manual", sin margen.
4. "Volver" regresa a `vistaPrevia`.

**E · Cache**
1. `install` guarda el shell.
2. `activate` borra versiones viejas.
3. `fetch` cache-first, guarda copias válidas y cae a `index.html` si no hay red.

### Guion de 30 segundos

> "La app muestra una tarjeta de pre-permiso: solo cuando el usuario pulsa
> 'Permitir ubicación' se llama a `getCurrentPosition`, porque Safari exige un
> clic. Antes, la app consulta el estado del permiso con `permissions.query`
> sin abrir el diálogo. Si hay éxito, clasifico el margen de error en GPS,
> Wi-Fi o IP. Si falla, traduzco el código a un mensaje y ofrezco dos salidas:
> reintentar sin GPS o elegir una zona de ejemplo. La lógica está separada en
> `geo-helper.js` y el service worker guarda el shell para que abra sin red."

---

## 12. Dónde verlo funcionando (DevTools)

- **DevTools → ⋮ → More tools → Sensors → Location** → elige una posición o
  "Location unavailable" para probar éxito, precisión y `SIN_SENAL`.
- **Candado de la URL → Permisos → Ubicación** → conceder, bloquear y revocar.
- **Application → Service Workers** → estado del SW y versión.
- **Application → Cache Storage → `ubicacion-v7`** → los archivos del shell.
- **Network → Offline + recargar** → la app debe abrir desde el cache.
- **Consola** → "Service Worker registrado." si todo salió bien.
- **Móvil real** → la precisión y el diálogo nativo cambian según el equipo;
  en laptop sin GPS es normal ver márgenes grandes.
