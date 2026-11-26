# Mi Ubicación · Práctica PWA

Práctica de geolocalización con **pre-permiso**, **diagnóstico de precisión** y **plan B manual**.

Demo: <https://josue-rg.github.io/pwa-geolocalizacion/>

## Qué hace

1. Muestra una tarjeta explicativa **antes** de abrir el diálogo nativo de ubicación.
2. Solo cuando tocas **Permitir ubicación** llama a `navigator.geolocation.getCurrentPosition()`.
3. Clasifica el margen de error (`coords.accuracy`) en:
   - **≤ 50 m** → GPS de alta precisión.
   - **≤ 500 m** → ubicación aproximada por Wi-Fi o antenas.
   - **> 500 m** → ubicación muy aproximada por dirección IP.
4. Si niegas el permiso, no hay soporte o el navegador da `TIMEOUT`, ofrece:
   - **Reintentar sin GPS** (`enableHighAccuracy: false`).
   - **Elegir una zona manual** con coordenadas de ejemplo.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `index.html` | Estructura de la pantalla: pre-permiso, resultado, error y zonas. |
| `styles.css` | Estilos responsive, sin frameworks ni fuentes externas. |
| `geo-helper.js` | **Toda la lógica de ubicación**: soporte, permiso, promesa de coordenadas, precisión y zonas. No toca el DOM. |
| `app.js` | Conecta botones y pinta las tarjetas. |
| `sw.js` | Service Worker: precaché del shell (incluye `./geo-helper.js`) y funcionamiento offline. |
| `manifest.json` | Datos de instalación de la PWA. |
| `icons/` | Iconos 192, 512 y maskable. |

## Cómo funciona el flujo

```
Tarjeta de pre-permiso
        │  clic en "Permitir ubicación"
        ▼
GeoHelper.obtenerUbicacion()
        │
        ├── éxito ──► coordenadas + margen ──► badge de precisión
        │
        └── error ──► PERMISO / TIMEOUT / SIN_SENAL
                          │
                          ├── Reintentar sin GPS
                          └── Selector de zona manual
```

La tarjeta de pre-permiso es importante en **iPhone**: Safari bloquea o ignora
las solicitudes de ubicación que no vengan de un clic real del usuario. Por eso
`getCurrentPosition()` se llama directamente dentro del manejador del clic.

## Reglas de la práctica

- **JavaScript vanilla**, sin librerías.
- **Cero `async` / `await`**: todo usa `new Promise()`, `.then()` y `.catch()`.
- **Rutas relativas** (`./`) para que funcione en GitHub Pages.
- `./geo-helper.js` está incluido en el precaché de `sw.js`.
- La geolocalización exige **HTTPS** o `localhost` (contexto seguro).

## Probar en local

```bash
python -m http.server 8080
```

Abre <http://localhost:8080>. No abras el `index.html` con doble clic: con
`file://` el navegador bloquea la geolocalización y el Service Worker.

### Casos para probar

| Caso | Cómo simularlo |
| --- | --- |
| Permiso concedido | Acepta el diálogo del navegador. |
| Permiso denegado | Bloquea la ubicación desde el candado de la barra y recarga. |
| Sin señal | DevTools → Sensors → Location → *Location unavailable*. |
| Zona manual | Pulsa “Elegir zona manualmente” en cualquier momento. |
| Sin conexión | DevTools → Network → Offline y recarga: el shell sale del caché. |

En Chrome/Edge: **DevTools → ⋮ → More tools → Sensors → Location** permite
elegir una posición y ver cómo cambia `coords.accuracy`.

> El `TIMEOUT` real depende del equipo. En laptops sin GPS suele aparecer al
> exigir `enableHighAccuracy: true`; también puedes forzarlo desconectando la
> ubicación del sistema y esperando los 10 segundos.

## Notas por plataforma

- **iPhone / Safari:** el permiso se pide solo con un clic. Safari y la PWA
  instalada en la pantalla de inicio manejan permisos separados.
- **Laptops / escritorio sin GPS:** el navegador triangula con Wi-Fi o IP, así
  que el margen es mayor. El botón **Reintentar sin GPS** evita el `TIMEOUT`.
- **Android:** el diálogo nativo puede ofrecer “precisa” o “aproximada”; si se
  elige aproximada, el margen será grande aunque haya GPS.

## Publicación

El proyecto se sirve con GitHub Pages desde la rama `main`, carpeta raíz:

<https://josue-rg.github.io/pwa-geolocalizacion/>

Si cambias archivos del shell, sube la versión de `CACHE` en `sw.js`
(por ejemplo `ubicacion-v2`) para que los navegadores descarten el caché viejo.
