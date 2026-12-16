# Validación local — Dispatcher | UNE en Línea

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
| `npm test` | 60 pruebas aprobadas, 0 fallidas, 0 omitidas |
| `npm run build` | Correcto; 35 páginas generadas en `dist/` |
| HTML generado (`dist/**/index.html`) | 24 `data-form-id` únicos; sin duplicados |
| Búsqueda de `/api/forms/inscripcion` en `src/` | 0 coincidencias |
| Búsqueda de `/api/forms/inscripcion` en `dist/` | 0 coincidencias |
| Búsqueda de `/v1/submissions` en `dist/**/*.js` | Presente en el chunk del helper |

Las 10 pruebas nuevas están en `server/test/dispatcher.test.mjs` y usan `fetch` simulado con datos ficticios.

## Matriz de casos

| Caso | Cubierto por | Resultado | Limitación |
|---|---|---|---|
| Build y cobertura de IDs | `npm run build`, revisión de HTML, prueba de matriz de 22 CTA | Aprobado | Cobertura por HTML y mapa; sin navegador E2E |
| Petición saliente | Pruebas de URL, método, headers, envelope y payload | Aprobado | Solo con `fetch` simulado |
| HTTP 202 | Prueba de confirmación y bloqueo de reenvío posterior | Aprobado | Redirección verificada por código, no E2E |
| HTTP 200 u otro no 202 | Prueba de HTTP 200 que no confirma | Aprobado | Otros códigos comparten la misma rama |
| HTTP 400 | Prueba de rechazo definitivo y clave nueva | Aprobado | Sin respuesta real del dispatcher |
| HTTP 503 (inscripción deshabilitada) | Prueba de resultado incierto y mensaje de indisponibilidad | Aprobado a nivel unitario | Sin E2E ni servicio real |
| HTTP 429, 500, 404, 502/504 y HTML no JSON | Rama común `HTTP_NO_202` revisada por código | No ejecutado individualmente | Falta prueba de navegador/servicio |
| Timeout y fallo de red | Pruebas de `TimeoutError` y error de red; reutilización de clave | Aprobado | CORS simulado no ejecutado en navegador |
| Doble clic y recarga | Prueba de bloqueo de concurrencia; clave generada al crear el cliente | Aprobado a nivel unitario | Recarga no ejecutada en navegador |
| URL o `form_id` ausente | Pruebas de bloqueo sin llamada a `fetch` | Aprobado | — |
| Exclusividad éxito/error | Búsqueda estática en `src/` y `dist/` | Aprobado estáticamente | Sin aserción de red en tiempo de ejecución |
| Flujos fuera de alcance | Revisión de diff y búsqueda de cambios en `src/pages/encuestas/` | Sin modificaciones | Sin E2E de la encuesta |

## Brechas de la validación local

- No hay Playwright ni otro runner de navegador instalado en el proyecto; no se agregó una dependencia nueva.
- No se ejecutaron pruebas contra el dispatcher real, CORS real, PostgreSQL, cola, Apps Script/Forms ni Saeko.
- Las pruebas con `fetch` simulado no acreditan persistencia, deduplicación, CORS ni entrega reales.
- `astro check` no está configurado como script; no se ejecutó.

## Pendientes

Las pruebas E2E de navegador y la validación de integración real corresponden a un plan posterior con autorización explícita y servicio disponible.
