# Validación local — Dispatcher | UNE en Línea

**Actualización de la migración definitiva:** build aprobado, 31 pruebas focalizadas del cliente aprobadas y un caso Playwright aprobado desde el repositorio UNE que comprueba inscripción pausada sin UUID ni peticiones y envío de contacto con sus campos de procedencia. Las cifras de la suite general de abajo corresponden a la validación anterior.

**Fecha:** 2026-12-16  
**Rama:** `migracion_receptor_formularios`  
**Entorno:** Windows, PowerShell 7, Node `v26.14.0`, Astro `5.17.1`  
**Alcance:** validación local sin servicios reales ni despliegue  
**Documento relacionado:** `dispatcher_piloto.md`

## Comandos ejecutados

```bash
npm test
npm run build
```

### Resultados efectivos

| Verificación | Resultado |
|---|---|
| `npm test` | 79 pruebas aprobadas, 0 fallidas, 0 omitidas |
| `npm run build` | Correcto; 35 páginas generadas en `dist/` |
| HTML generado (`dist/**/*.html`) | 23 IDs activos y un aviso estático para inscripción |
| Búsqueda de `/api/forms/inscripcion` en `src/` | 0 coincidencias |
| Búsqueda de `/api/forms/inscripcion` en `dist/` | 0 coincidencias |
| Búsqueda de `/v1/submissions` en `dist/**/*.js` | Presente en el chunk del helper |

Las 29 pruebas del dispatcher están en `server/test/dispatcher.test.mjs` y usan `fetch`, reloj y espera simulados con datos ficticios.

## Matriz de casos

| Caso | Cubierto por | Resultado | Limitación |
|---|---|---|---|
| Build y cobertura de IDs | `npm run build`, revisión de HTML, prueba de matriz de 22 CTA | Aprobado | Cobertura por HTML y mapa; sin navegador E2E |
| Petición saliente | Pruebas de URL, método, headers, envelope y payload | Aprobado | Solo con `fetch` simulado |
| Clasificación de estados | `clasificarStatus` y pruebas de `2xx`, `4xx`, `5xx` | Aprobado | Solo unitario |
| HTTP 202 | Prueba de confirmación y bloqueo de reenvío posterior | Aprobado | Redirección verificada por código, no E2E |
| HTTP 200/201/204 u otro no 202 | Pruebas de resultado definitivo sin reintento | Aprobado | Sin respuesta real del dispatcher |
| HTTP 400 y 422 | `400` de validación y `422`: clave nueva; `400` de configuración o sin código: sin reintento, conserva clave y permite contacto | Aprobado | Sin respuesta real del dispatcher |
| HTTP 408/425/429/500/502/504 | Pruebas de reintento único con mismo cuerpo y clave; espera de 2 s; dos fallos agotan | Aprobado | `fetch` y espera simulados |
| Límite total de 10 s y timeouts | Pruebas de timeout de 4 s, timeout restante de 1.5 s, corte con menos de 1 s útil y `Retry-After` | Aprobado | Reloj simulado; sin navegador |
| HTTP 503 genérico o `form_disabled` | Genérico: reintento con la misma solicitud; `form_disabled`: indisponibilidad y contacto sin reintento | Aprobado a nivel unitario | Sin E2E ni servicio real |
| HTTP 401/403/404/409 | Pruebas de resultado definitivo sin reintento | Aprobado | Sin respuesta real del dispatcher |
| Timeout y fallo de red | Pruebas de `TimeoutError` y error de red; dos intentos y clave reutilizada | Aprobado | CORS simulado no ejecutado en navegador |
| Doble clic y concurrencia | Pruebas de bloqueo durante petición y durante la espera | Aprobado a nivel unitario | Sin navegador |
| Recarga | Clave generada al crear el cliente; estado terminal bloquea más envíos en la instancia | Aprobado por código | Recarga no ejecutada en navegador |
| URL o `form_id` ausente | Pruebas de bloqueo sin llamada a `fetch` y opción de contacto | Aprobado | — |
| WhatsApp de contingencia | Pruebas unitarias del enlace y el borrador; revisión de condiciones en código y del aviso inicialmente oculto en el HTML generado de inscripción y solicitud de información | Aprobado unitario/estático | Sin comprobación visual ni apertura de WhatsApp en navegador |
| Exclusividad éxito/error | Búsqueda estática en `src/` y `dist/` | Aprobado estáticamente | Sin aserción de red en tiempo de ejecución |
| Flujos fuera de alcance | Revisión de diff y búsqueda de cambios en `src/pages/encuestas/` | Sin modificaciones | Sin E2E de la encuesta |

## Comprobación manual en localhost

Escenarios esperados, pendientes de ejecutar en navegador. Usa datos ficticios.

1. En una terminal de PowerShell, levanta este receptor local. Cambia `$env:MOCK_RESPUESTAS` según el caso; para reiniciar el contador, detén el mock con `Ctrl+C` y vuelve a ejecutar el bloque.

   ```powershell
   $env:MOCK_RESPUESTAS = '500'
   @'
   const http = require("node:http");
   const estados = process.env.MOCK_RESPUESTAS.split(",");
   let intentos = 0;
   http.createServer((req, res) => {
     res.setHeader("Access-Control-Allow-Origin", "*");
     res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
     res.setHeader("Access-Control-Allow-Headers", "Content-Type");
     if (req.url !== "/v1/submissions") return res.writeHead(404).end();
     if (req.method === "OPTIONS") return res.writeHead(204).end();
     if (req.method !== "POST") return res.writeHead(405).end();
     req.on("end", () => {
       const [estado, code] = estados[Math.min(intentos++, estados.length - 1)].split(":");
       const status = Number(estado);
       const body = code ? { code } : {};
       if (status === 422 || code === "invalid_fields") body.fields = { correo: "INVALID_EMAIL" };
       console.log(`POST #${intentos} -> ${status}`);
       res.writeHead(status, { "Content-Type": "application/json" });
       res.end(JSON.stringify(body));
     });
     req.resume();
   }).listen(8787, "127.0.0.1");
   '@ | node -
   ```

2. Desde la raíz del repositorio, en otra terminal, ejecuta:

   ```powershell
   $env:PUBLIC_DISPATCHER_URL = 'http://127.0.0.1:8787'
   npm run dev
   ```

3. Abre la URL indicada por Astro y prueba `/formulario-inscripcion/`, `/contacto/solicitarinformacion/` y el CTA de `/`. En **Red**, activa **Preserve log**, filtra por `submissions` y cuenta solo los `POST`. Recarga el formulario al cambiar de caso.

| `MOCK_RESPUESTAS` | Resultado esperado |
|---|---|
| `500` | Dos `POST` separados por unos 2 s, con el mismo cuerpo y clave. Sin redirección; aparece el recuadro rojo con el enlace. |
| `500,202` | Dos `POST` con el mismo cuerpo y clave. Solo el `202` redirige a gracias; no aparece WhatsApp. |
| `200` | Un `POST`, sin redirección. Aparece el aviso con WhatsApp por el resultado definitivo. |
| `503,202` | Dos `POST` con el mismo cuerpo y clave; el `202` confirma y redirige. |
| `503:form_disabled` | Un `POST`; se conservan los datos y se muestra la indisponibilidad con WhatsApp. |
| `400:invalid_form_id` | Un `POST`; se conservan los datos y se ofrece WhatsApp sin reintento. |
| `400:invalid_fields,202` o `422,202` | El primer `POST` pide revisar el correo, sin enlace. Al corregir y enviar de nuevo, el segundo usa una clave nueva y el `202` redirige. |

4. En los casos con aviso, inspecciona `href`: debe apuntar a `https://wa.me/3380000801` y el parámetro `text` debe contener el trámite y el programa seleccionado, sin nombre, teléfono ni correo. No hace falta abrir WhatsApp ni enviar el mensaje para verificar el enlace.

## Brechas de la validación local

- No hay Playwright ni otro runner de navegador instalado en el proyecto; no se agregó una dependencia nueva.
- No se ejecutaron pruebas contra el dispatcher real, CORS real, PostgreSQL, cola, Apps Script/Forms ni Saeko.
- Las pruebas con `fetch` simulado no acreditan persistencia, deduplicación, CORS ni entrega reales.
- `astro check` no está configurado como script; no se ejecutó.

## Pendientes

Las pruebas E2E de navegador y la validación de integración real corresponden a un plan posterior con autorización explícita y servicio disponible.
