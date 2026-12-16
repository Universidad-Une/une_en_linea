# Dispatcher de formularios — Piloto UNE en Línea

**Rama:** `migracion_receptor_formularios`  
**Fecha:** 2026-12-16  
**Plan operativo:** `Plan_Ejecucion_Dispatcher_Formularios_UNE.md` (v0.5)  
**Inventario conciliado:** `01_inventario_formularios.md`  
**CSV de referencia:** `formularios_une_en_linea.csv`  
**Estado:** adaptación local implementada; build y pruebas unitarias aprobados; validación E2E de navegador pendiente — pendiente de integración con el dispatcher

> Documento de la adaptación local del cliente. No autoriza configurar servicios reales, desplegar ni modificar producción. Las pruebas usan datos ficticios y un `fetch` simulado; no acreditan CORS, persistencia, deduplicación ni entrega reales.

## 1. Decisiones aprobadas

- **IDs definitivos:** los **24 `form_id` del CSV** son la referencia definitiva, uno por ubicación.
- **Procedencia independiente:** `form_home` se conserva como valor de `origenFormulario`; no sustituye al `form_id`.
- **Inscripción:** se integra bajo el mismo contrato. Su deshabilitación temporal se gestiona desde el dispatcher (por ejemplo, HTTP `503`); el cliente muestra indisponibilidad sin envío alternativo.
- **Catálogo académico:** las inconsistencias de preselección se documentan sin modificar catálogo, opciones ni páginas.
- **Campos y normalizaciones:** se conservan los ocho campos efectivos y las validaciones existentes. `compromiso` solo se valida en el navegador y no se envía, igual que antes.
- **Resultados inciertos:** se reutiliza la misma clave de idempotencia y el contenido original del envío; no se genera en silencio una solicitud nueva con datos modificados.
- **Receptor exclusivo:** los formularios migrados no envían a `/api/forms/inscripcion` ni tienen fallback. Sin `PUBLIC_DISPATCHER_URL`, bloquean el envío.

## 2. Matriz de contratos (24 IDs)

Todas las rutas comparten el mismo endpoint y el mismo esquema de `fields`. La columna «Origen» es el valor de `origenFormulario`; `rutaProcedencia` es la ruta real de la página.

| # | form_id | Ruta / página | Componente / variante | Origen | Programa preseleccionado / nota |
|---:|---|---|---|---|---|
| 1 | `une_en_linea_inscripcion` | `/formulario-inscripcion` | `Form.astro` (`variant="inscripcion"`) | `inscripcion` | Selector completo. `compromiso` local no enviado |
| 2 | `une_en_linea_contacto_solicitar_informacion` | `/contacto/solicitarinformacion` | `Form.astro` (`variant="contacto"`) | `contacto` | Selector completo. `compromiso` local no enviado |
| 3 | `une_en_linea_cta_home` | `/` | `GeneralCTA.astro` | `form_home` | Sin preselección |
| 4 | `une_en_linea_cta_admisiones` | `/acerca/admisiones` | `GeneralCTA.astro` | `form_home` | Sin preselección |
| 5 | `une_en_linea_cta_apoyos` | `/acerca/apoyos` | `GeneralCTA.astro` | `form_home` | Sin preselección |
| 6 | `une_en_linea_cta_modelo_educativo` | `/acerca/modelo-educativo` | `GeneralCTA.astro` | `form_home` | Sin preselección |
| 7 | `une_en_linea_cta_plataforma` | `/acerca/plataforma` | `GeneralCTA.astro` | `form_home` | Sin preselección |
| 8 | `une_en_linea_cta_preguntas_frecuentes` | `/acerca/preguntasfrecuentes` | `GeneralCTA.astro` | `form_home` | Sin preselección |
| 9 | `une_en_linea_cta_bachillerato` | `/oferta-academica/bachillerato` | `GeneralCTA.astro` | `form_home` | Bachillerato en linea |
| 10 | `une_en_linea_cta_lic_administracion` | `/oferta-academica/licenciaturas/administracion` | `GeneralCTA.astro` | `form_home` | Lic. en administracion |
| 11 | `une_en_linea_cta_lic_administracion_sistemas_informacion` | `/oferta-academica/licenciaturas/administracion_sistemas_informacion` | `GeneralCTA.astro` | `form_home` | Lic. en ad de sistemas de informacion |
| 12 | `une_en_linea_cta_lic_comercio_y_negocios_globales` | `/oferta-academica/licenciaturas/comercio_y_negocios_globales` | `GeneralCTA.astro` | `form_home` | Lic. en comercio y negocios globales |
| 13 | `une_en_linea_cta_lic_comunicacion` | `/oferta-academica/licenciaturas/comunicacion` | `GeneralCTA.astro` | `form_home` | Lic. en comunicacion |
| 14 | `une_en_linea_cta_lic_contaduria` | `/oferta-academica/licenciaturas/contaduria` | `GeneralCTA.astro` | `form_home` | Lic. en contaduria |
| 15 | `une_en_linea_cta_lic_derecho` | `/oferta-academica/licenciaturas/derecho` | `GeneralCTA.astro` | `form_home` | Lic. en derecho |
| 16 | `une_en_linea_cta_lic_diseno_grafico` | `/oferta-academica/licenciaturas/diseno_grafico` | `GeneralCTA.astro` | `form_home` | Lic. en diseño grafico |
| 17 | `une_en_linea_cta_lic_educacion` | `/oferta-academica/licenciaturas/educacion` | `GeneralCTA.astro` | `form_home` | Lic. en educacion |
| 18 | `une_en_linea_cta_lic_ingenieria_desarrollo_sistemas_digitales` | `/oferta-academica/licenciaturas/ingenieria_desarrollo_sistemas_digitales` | `GeneralCTA.astro` | `form_home` | **Sin preselección ni opción en el catálogo** |
| 19 | `une_en_linea_cta_lic_ingenieria_industrial` | `/oferta-academica/licenciaturas/ingenieria_industrial` | `GeneralCTA.astro` | `form_home` | Ing. industrial |
| 20 | `une_en_linea_cta_lic_mercadotecnia` | `/oferta-academica/licenciaturas/mercadotecnia` | `GeneralCTA.astro` | `form_home` | Lic. en mercadotecnia |
| 21 | `une_en_linea_cta_lic_psicologia` | `/oferta-academica/licenciaturas/psicologia` | `GeneralCTA.astro` | `form_home` | Lic. en psicologia |
| 22 | `une_en_linea_cta_maestria_administracion_negocios` | `/oferta-academica/maestrias/maestria_administracion_negocios` | `GeneralCTA.astro` | `form_home` | Maestria en administracion de negocios |
| 23 | `une_en_linea_cta_maestria_educacion` | `/oferta-academica/maestrias/maestria_educacion` | `GeneralCTA.astro` | `form_home` | Maestria en educacion |
| 24 | `une_en_linea_cta_maestria_mercadotecnia_digital` | `/oferta-academica/maestrias/maestria_mercadotecnia_digital` | `GeneralCTA.astro` | `form_home` | **Sin preselección ni opción en el catálogo** |

**Excluido:** `encuesta_egresados_2026` (`src/pages/encuestas/` → Spark API). Permanece sin cambios.

## 3. Contrato de envío

```http
POST ${PUBLIC_DISPATCHER_URL}/v1/submissions
Content-Type: application/json
Accept: application/json
```

```json
{
  "form_id": "<uno de los 24 IDs>",
  "idempotency_key": "<UUID generado por instancia de formulario>",
  "fields": {
    "origenFormulario": "form_home",
    "rutaProcedencia": "/ruta/real",
    "nombres": "...",
    "programaAcademico": "...",
    "telefonoContacto": "0000000000",
    "correo": "prueba@ejemplo.test",
    "edad": "25 - 34",
    "mediosSeleccionados": ["Facebook"]
  }
}
```

### Esquema de `fields` y normalización

Se conserva `validarInscripcion` de `server/validacion.mjs`, que corre en el navegador:

| Campo | Tipo | Regla vigente |
|---|---|---|
| `origenFormulario` | string opcional | `inscripcion`, `contacto` o `form_home` según el componente |
| `rutaProcedencia` | string opcional | `window.location.pathname` |
| `nombres` | string obligatorio | Recorte de espacios; máx. 500 |
| `programaAcademico` | string obligatorio | Una de las 14 opciones de `CAMPOS_INSCRIPCION` |
| `telefonoContacto` | string obligatorio | Exactamente 10 dígitos |
| `correo` | string obligatorio | Formato de correo; máx. 500 |
| `edad` | string obligatorio | Uno de los 5 rangos publicados |
| `mediosSeleccionados` | string[] obligatorio | Al menos una opción; sin duplicados; admite un texto libre de «Otro» (máx. 500) |

`compromiso` no forma parte de `fields`: es validación local de `Form.astro` y no se envía. No existe un campo `modalidad` separado. Las opciones y etiquetas se mantienen tal cual; los identificadores de preguntas de Google Forms y las reglas de entrega no pasan al cliente.

## 4. Idempotencia y manejo de resultados

- La clave UUID se genera **al crear el cliente por instancia de formulario**, fuera del `submit`.
- El primer intento guarda una copia del contenido enviado.
- **Envío concurrente:** se bloquea; una segunda llamada no genera petición.
- **HTTP `202`:** única confirmación válida. Redirige a `/contacto/gracias` (Form) o `/contacto/gracias/?source=${formSource}` (CTA). No hay reintento posterior en la misma instancia.
- **HTTP `400`:** rechazo definitivo de validación. Se muestran los campos, se descarta el envío pendiente y el siguiente intento corregido usa una clave nueva.
- **Cualquier otro resultado (`200`, `404`, `429`, `500`, `502`, `503`, `504`, HTML no JSON, timeout, fallo de red o CORS):** no se confirma ni redirige. Se conserva la clave y el contenido original; el siguiente intento reenvía exactamente ese contenido con la misma clave, aunque el formulario se haya editado. El mensaje indica que se reutilizó el envío original.
- **`503` (inscripción deshabilitada):** mensaje de indisponibilidad temporal, datos conservados, sin envío alternativo.
- **URL o `form_id` ausente / ruta sin ID registrado:** envío bloqueado sin petición y sin fallback.
- **Recarga:** nueva instancia de página, nueva clave.
- **WhatsApp:** en el CTA queda como enlace de contacto manual (`wa.me/3380000801`) sin precargar datos del formulario. El botón «Intentar de nuevo» reintenta el envío al dispatcher.

## 5. Implementación

| Archivo | Cambio |
|---|---|
| `src/lib/dispatcher_formularios.mjs` | Helper común: matriz ruta → `form_id`, normalización de ruta, envelope, cliente con URL configurable, timeout, bloqueo de concurrencia, idempotencia, manejo de resultados y mensajes comunes |
| `src/components/inscripcion/Form.astro` | `formId` por variante (`inscripcion` / `contacto`), `data-form-id`, cliente con timeout de 35 s, éxito solo con `202`, reintento del envío original |
| `src/components/sections/shared/GeneralCTA.astro` | `formId` por prop o ruta, `data-form-id`, cliente con timeout de 15 s, botón de reintento al dispatcher y enlace manual de WhatsApp |
| `.env.example` | Documenta `PUBLIC_DISPATCHER_URL` (sin valor real) |
| `server/test/dispatcher.test.mjs` | Pruebas unitarias del helper con `fetch` simulado |
| `docs/dispatcher/01_inventario_formularios.md` | Inventario conciliado con los 24 IDs aprobados y decisiones |

`server/api.mjs`, SQLite, el worker, Apps Script y la encuesta de egresados no se modificaron. El flujo legado queda reservado para retiro controlado.

## 6. Inconsistencias del catálogo académico

- `programaPorPagina` (GeneralCTA) preselecciona 14 de las 16 rutas académicas. Faltan `ingenieria_desarrollo_sistemas_digitales` y `maestria_mercadotecnia_digital`.
- Esas dos opciones tampoco existen en `CAMPOS_INSCRIPCION` (`server/validacion.mjs`), que replica el catálogo del Google Form vigente.
- Efecto: en esas páginas el campo inicia vacío y la persona debe elegir una opción disponible. No se agregaron opciones ni se modificó la validación porque excede el alcance de la migración y requiere validar el catálogo de destino.
- Ambas páginas conservan su `form_id` definitivo y envían el esquema común.

## 7. Configuración y operación local

```dotenv
PUBLIC_DISPATCHER_URL=
```

- Es una variable pública de **build** (sin credenciales). Se lee en el cliente como `import.meta.env.PUBLIC_DISPATCHER_URL`.
- Sin valor, los formularios muestran un error recuperable y no realizan peticiones.
- Para pruebas locales puede levantarse un receptor ficticio y exportar la variable antes de `npm run dev` o `npm run build`.
- **Nota de despliegue (fuera de alcance):** `deploy.sh` excluye `.env*` del build temporal y solo exporta `SITE_NOINDEX`; en el plan de integración deberá inyectarse `PUBLIC_DISPATCHER_URL` por entorno. No se modificó `deploy.sh`.

## 8. Validación local

Comandos ejecutados el 2026-12-16:

| Comando | Resultado |
|---|---|
| `npm test` | **60 pruebas aprobadas, 0 fallidas** (incluye 10 nuevas de `dispatcher.test.mjs`) |
| `npm run build` | **Correcto**; 35 páginas generadas |
| Revisión de HTML generado | **24 `data-form-id` únicos** (2 de `Form.astro` + 22 de `GeneralCTA.astro`) |
| Revisión de `src/` y `dist/` | **Sin referencias** a `/api/forms/inscripcion` |

Cobertura de las pruebas nuevas: matriz de 22 CTA, normalización de rutas, envelope, generación de clave fuera del submit, `202` como única confirmación, `200` no confirmado, reutilización de clave y contenido original, rechazo `400` con clave nueva, bloqueo sin URL o `form_id`, bloqueo de concurrencia, fallo de red/timeout y `503`.

**Limitaciones:** el repositorio no tiene Playwright ni otro runner de navegador instalado; no se ejecutaron pruebas E2E en navegador, ni pruebas contra un dispatcher real, CORS real, PostgreSQL, cola o Apps Script/Forms. `astro check` no está configurado como script del proyecto. El detalle está en `02_validacion_local.md`.

## 9. Fuera de alcance y no realizado

- No se configuró ni desplegó el dispatcher real (Fastify, PostgreSQL, PM2, Nginx, DNS, CORS).
- No se registraron formularios en el servicio real ni se probaron persistencia, deduplicación o entrega.
- No se hizo merge a `preview`/`main`, ni push, ni intervención en producción.
- No se drenaron colas, no se modificaron datos históricos ni se detuvieron API o worker.
- No se activó la convivencia de destinos ni el corte a Saeko.
- No se modificó la encuesta de egresados.

## 10. Pendientes para el plan de integración real

1. Documento rector `dispatcher-formularios-une.md` y confirmación del contrato de `fields` con el responsable del dispatcher.
2. URL real por entorno e inyección de `PUBLIC_DISPATCHER_URL` en el build de despliegue.
3. Orígenes CORS autorizados para producción y preview.
4. Persistencia, idempotencia y entrega reales; adaptador Apps Script/Forms/Sheets.
5. Política de disponibilidad de inscripción y manejo de `503` en el servicio real.
6. Estrategia de retiro controlado del backend legado y de la cola pendiente.
7. Corrección del catálogo académico en un cambio separado.

**Cierre:** adaptación local implementada y con validación unitaria/de build aprobada. La validación E2E en navegador queda pendiente por falta de runner instalado; no se declara como validación completa de Fase 3.1. Pendiente de integración con el dispatcher.
