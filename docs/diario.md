# Diario digital inteligente

Módulo de noticias de la pantalla de inicio (solo admin). **Por defecto es gratis**: no usa IA ni claves pagas.

## Cómo funciona
1. El reloj de Vercel llama a `GET /api/noticias` a las 00, 04, 08, 12, 16 y 20 h (Argentina), con la app abierta o cerrada. El botón Actualizar usa `POST` (solo admin, mínimo 10 minutos entre pedidos).
2. `servidor/diario/leer.js` baja los canales RSS (un reintento por fuente) y verifica fecha, imagen y dirección canónica en la página original.
3. `motor.js` saca repetidas, junta en una sola las que cuentan el mismo hecho, elige y guarda. Si algo falla, lo publicado no se toca y el error queda anotado.
4. `gratis.js` puntúa con reglas fijas. `ia.js` es la versión paga, apagada.
5. `servidor/reglas` tiene lo que comparten servidor y pantalla: puntaje, portada, filtros, gustos y fuentes.

| | Gratis | Con IA |
|---|---|---|
| Selección | palabras clave, fuente, novedad y cobertura | criterio de la IA |
| Texto | título y adelanto del medio; traducción del navegador (Chrome o Edge) | título, bajada y resumen propios en español |
| Análisis y oportunidad de negocio | no | sí |
| Repetidas | títulos parecidos | títulos parecidos y criterio de la IA |

## Base de datos (Firestore)
- `noticias/{id}`: el `id` sale de la dirección original. Nunca se borran. Se guardan las que pasan el filtro, no los miles de titulares leídos.
- `diarioEstados/{id}`: leída, guardada o descartada. Sin documento = pendiente. El servidor no puede escribirlos.
- `diario/ajustes`, `diario/estado`, `diario/vistas` y `diarioCorridas/{inicio}` (registro de cada actualización).
- No hace falta crear índices: el archivo se recorre por fecha, de a 100, y los demás filtros se aplican en pantalla.

## Variables de entorno (Vercel)
| Variable | Obligatoria | Para qué |
|---|---|---|
| `CRON_SECRET` | sí | que solo el reloj de Vercel pueda actualizar |
| `DIARIO_USUARIO`, `DIARIO_CLAVE` | sí | usuario de Firebase `diario@intranet.castresana.com.ar`, que solo escribe noticias |
| `ANTHROPIC_API_KEY` | no | solo para la versión con IA, junto con el tilde de Ajustes |

## Puesta en marcha
1. Crear el usuario `diario@intranet.castresana.com.ar` en Firebase Authentication.
2. Publicar `firestore.rules` a mano en la consola.
3. Cargar las tres variables obligatorias en Vercel.
4. Publicar el código y tocar Actualizar.

## Costos
- Gratis: US$ 0. Entra en los planes sin cargo de Vercel y Firebase con el uso previsto.
- Con IA: lo cobra Anthropic por uso. Hay un tope mensual en Ajustes (US$ 5); al llegar, sigue gratis. El gasto se calcula después de cada pedido, así que puede pasarse por centavos.

## Límites conocidos
- El plan gratis de Vercel puede correr la tarea hasta una hora después.
- Sin canal RSS utilizable: Reuters, Bloomberg, Financial Times, Anthropic, Stanford HAI, Meta AI, BarBend, HYROX, CrossFit.com, Food & Wine, Hospitality Technology, Search Engine Land, Marketing Week, 50 Best, PubMed y JSCR. VentureBeat y Club Industry suelen rechazar la lectura automática.
- No hay búsqueda web abierta: solo se leen las fuentes de la lista, ampliable desde Ajustes.

## Dependencias
`fast-xml-parser` (lee RSS), `@anthropic-ai/sdk` (solo con IA), `firebase` (ya estaba).

## Pruebas
`npx react-scripts test src/diarioServidor` y `npx react-scripts test src/panel`. En la compu, `npm start` guarda el diario en `.diario-local.json`, que no se sube.
