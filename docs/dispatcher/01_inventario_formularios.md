# Inventario de formularios — UNE en Línea

**Documento:** Fase 1 — Descubrimiento y auditoría (conciliado con el CSV)
**Estado:** Inventario aprobado; IDs definitivos confirmados
**Fecha:** 2026-12-15
**Repositorio:** `une_en_linea` (Astro 5.17.1 + servidor Node propio en `server/`)
**Dominio de producción:** `une-enlinea.com`
**Rama de trabajo:** `migracion_receptor_formularios`
**Documentos de referencia:** `Plan_Ejecucion_Dispatcher_Formularios_UNE.md` (operativo), `dispatcher-formularios-une.md` (rector, pendiente en el repositorio), `dispatcher_piloto.md` (matriz de contratos y adaptación local)

> Auditoría conciliada con `formularios_une_en_linea.csv`: los **24 `form_id` del CSV son definitivos** y `form_home` se conserva solo como valor de procedencia (`origenFormulario`). No se incluyen credenciales, datos reales ni tokens.

## 0. Resumen

**Objetivo de la migración:** incorporar de forma progresiva los formularios de captación de UNE en Línea al **dispatcher global** (`POST /v1/submissions`). El alcance incluye inscripción, contacto y CTA, aunque su entrega actual pasa por una API propia y Google Forms, con Google Sheets como destino operativo reportado.

No existe aún código de integración con el dispatcher en este repositorio. Los formularios de captación envían a una API del mismo origen y el servidor Node hace la entrega posterior.

Flujo legado previo a la adaptación (se conserva reservado para retiro controlado):

1. Navegador → `POST /api/forms/inscripcion` (mismo origen).
2. `server/api.mjs` valida (`server/validacion.mjs`), aplica rate limit y encola el envío en SQLite (`server/schema.sql`, `server/cola.mjs`).
3. Respuesta `202` con `{ success: true, queued: true, requestId }`.
4. `server/worker.mjs` toma el trabajo pendiente y envía `{ secret, requestId, data }` a Google Apps Script (`GOOGLE_FORMS_SCRIPT_URL`, `GOOGLE_FORMS_SHARED_SECRET`); Apps Script deduplica por `requestId` y escribe en Google Forms.

En desarrollo, `astro.config.mjs` proxya `/api/forms/inscripcion` a `http://127.0.0.1:${API_PORT || 4322}`; en producción se resuelve con el servidor Node detrás de nginx.

Se detectaron **3 bloques a migración** (inscripción, solicitud de información y CTA compartido), con **24 ubicaciones** en total y **24 `form_id` definitivos** (uno por ubicación, según el CSV). La encuesta de egresados 2026 queda fuera de alcance.

## 1. Formularios candidatos a migración

### 1.1 Formularios principales

| form_id definitivo | Sitio/dominio | Ruta y componente (archivo) | Páginas/variantes donde aparece | Campos enviados (`fields`) | Valores fijos | Destino actual / intermediarios | Éxito, error y redirección | Estado | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `une_en_linea_inscripcion` | une-enlinea.com | `src/components/inscripcion/Form.astro` | `src/pages/formulario-inscripcion.astro` (`<Form />`) | `origenFormulario`, `rutaProcedencia`, `nombres`, `programaAcademico`, `telefonoContacto`, `correo`, `edad`, `mediosSeleccionados[]` | `origenFormulario` = `inscripcion` (prop `variant` por defecto); `rutaProcedencia` = ruta actual | `/api/forms/inscripcion` → SQLite → worker → Apps Script → Google Forms | ok (`response.ok && result.success===true`)→`/contacto/gracias`; error→mensaje en `#estado-inscripcion`; timeout 35 s | Activo | `compromiso` es validación local y **no se envía**. |
| `une_en_linea_contacto_solicitar_informacion` | une-enlinea.com | `src/components/inscripcion/Form.astro` | `src/pages/contacto/solicitarinformacion.astro` (`<Form variant="contacto" />`) | ídem | `origenFormulario` = `contacto` | ídem | ídem | Activo | Instancia de `Form.astro` con prop `variant="contacto"`; los campos son los mismos. |

### 1.2 CTA reutilizado — `GeneralCTA.astro`

`src/components/sections/shared/GeneralCTA.astro` recibe `formSource` (por defecto `"form_home"`) y `programa` (opcional). Envía `origenFormulario`, `rutaProcedencia`, `nombres`, `programaAcademico`, `telefonoContacto`, `correo`, `edad` y `mediosSeleccionados[]` (la opción `__otro__` se sustituye por el texto capturado). Destino: `POST /api/forms/inscripcion` → SQLite → worker → Apps Script → Google Forms. Éxito: mensaje de confirmación y redirección a `/contacto/gracias/?source=${formSource}`; 400 con `fields` → mensaje de campos; 429 → aviso; otros errores/timeout/sin conexión → mensaje y reintento por WhatsApp (`3380000801`); `AbortSignal.timeout`.

**Decisión aprobada:** cada una de las 22 instancias tiene su propio `form_id` definitivo, tomado del CSV (ver matriz completa en `dispatcher_piloto.md`). El componente compartido conserva `formSource = "form_home"` como valor de procedencia (`origenFormulario`), independiente del `form_id`, y `rutaProcedencia` identifica la página real de cada envío. Actualmente ninguna página pasa `formSource` ni `programa`: todas envían `origenFormulario: "form_home"`, y el programa preseleccionado depende de `programaPorPagina`.

| Página | `form_id` definitivo |
|---|---|
| `src/pages/index.astro` | `une_en_linea_cta_home` |
| `src/pages/acerca/admisiones.astro` | `une_en_linea_cta_admisiones` |
| `src/pages/acerca/apoyos.astro` | `une_en_linea_cta_apoyos` |
| `src/pages/acerca/modelo-educativo.astro` | `une_en_linea_cta_modelo_educativo` |
| `src/pages/acerca/plataforma.astro` | `une_en_linea_cta_plataforma` |
| `src/pages/acerca/preguntasfrecuentes.astro` | `une_en_linea_cta_preguntas_frecuentes` |
| `src/pages/oferta-academica/bachillerato.astro` | `une_en_linea_cta_bachillerato` |
| `src/pages/oferta-academica/licenciaturas/administracion.astro` | `une_en_linea_cta_lic_administracion` |
| `src/pages/oferta-academica/licenciaturas/administracion_sistemas_informacion.astro` | `une_en_linea_cta_lic_administracion_sistemas_informacion` |
| `src/pages/oferta-academica/licenciaturas/comercio_y_negocios_globales.astro` | `une_en_linea_cta_lic_comercio_y_negocios_globales` |
| `src/pages/oferta-academica/licenciaturas/comunicacion.astro` | `une_en_linea_cta_lic_comunicacion` |
| `src/pages/oferta-academica/licenciaturas/contaduria.astro` | `une_en_linea_cta_lic_contaduria` |
| `src/pages/oferta-academica/licenciaturas/derecho.astro` | `une_en_linea_cta_lic_derecho` |
| `src/pages/oferta-academica/licenciaturas/diseno_grafico.astro` | `une_en_linea_cta_lic_diseno_grafico` |
| `src/pages/oferta-academica/licenciaturas/educacion.astro` | `une_en_linea_cta_lic_educacion` |
| `src/pages/oferta-academica/licenciaturas/ingenieria_desarrollo_sistemas_digitales.astro` | `une_en_linea_cta_lic_ingenieria_desarrollo_sistemas_digitales` |
| `src/pages/oferta-academica/licenciaturas/ingenieria_industrial.astro` | `une_en_linea_cta_lic_ingenieria_industrial` |
| `src/pages/oferta-academica/licenciaturas/mercadotecnia.astro` | `une_en_linea_cta_lic_mercadotecnia` |
| `src/pages/oferta-academica/licenciaturas/psicologia.astro` | `une_en_linea_cta_lic_psicologia` |
| `src/pages/oferta-academica/maestrias/maestria_administracion_negocios.astro` | `une_en_linea_cta_maestria_administracion_negocios` |
| `src/pages/oferta-academica/maestrias/maestria_educacion.astro` | `une_en_linea_cta_maestria_educacion` |
| `src/pages/oferta-academica/maestrias/maestria_mercadotecnia_digital.astro` | `une_en_linea_cta_maestria_mercadotecnia_digital` |

| Página | `programaAcademico` preseleccionado |
|---|---|
| `src/pages/index.astro` | — |
| `src/pages/acerca/admisiones.astro` | — |
| `src/pages/acerca/apoyos.astro` | — |
| `src/pages/acerca/modelo-educativo.astro` | — |
| `src/pages/acerca/plataforma.astro` | — |
| `src/pages/acerca/preguntasfrecuentes.astro` | — |
| `src/pages/oferta-academica/bachillerato.astro` | Bachillerato en linea |
| `src/pages/oferta-academica/licenciaturas/administracion.astro` | Lic. en administracion |
| `src/pages/oferta-academica/licenciaturas/administracion_sistemas_informacion.astro` | Lic. en ad de sistemas de informacion |
| `src/pages/oferta-academica/licenciaturas/comercio_y_negocios_globales.astro` | Lic. en comercio y negocios globales |
| `src/pages/oferta-academica/licenciaturas/comunicacion.astro` | Lic. en comunicacion |
| `src/pages/oferta-academica/licenciaturas/contaduria.astro` | Lic. en contaduria |
| `src/pages/oferta-academica/licenciaturas/derecho.astro` | Lic. en derecho |
| `src/pages/oferta-academica/licenciaturas/diseno_grafico.astro` | Lic. en diseño grafico |
| `src/pages/oferta-academica/licenciaturas/educacion.astro` | Lic. en educacion |
| `src/pages/oferta-academica/licenciaturas/ingenieria_desarrollo_sistemas_digitales.astro` | — (sin mapeo en `programaPorPagina`) |
| `src/pages/oferta-academica/licenciaturas/ingenieria_industrial.astro` | Ing. industrial |
| `src/pages/oferta-academica/licenciaturas/mercadotecnia.astro` | Lic. en mercadotecnia |
| `src/pages/oferta-academica/licenciaturas/psicologia.astro` | Lic. en psicologia |
| `src/pages/oferta-academica/maestrias/maestria_administracion_negocios.astro` | Maestria en administracion de negocios |
| `src/pages/oferta-academica/maestrias/maestria_educacion.astro` | Maestria en educacion |
| `src/pages/oferta-academica/maestrias/maestria_mercadotecnia_digital.astro` | — (sin mapeo en `programaPorPagina`) |

### 1.3 Inconsistencias del catálogo académico (documentadas, sin cambios)

- `programaPorPagina` en `GeneralCTA.astro` mapea 14 de las 16 rutas académicas. Faltan `ingenieria_desarrollo_sistemas_digitales` y `maestria_mercadotecnia_digital`, por lo que en esas páginas `programaAcademico` inicia vacío y la persona debe elegir una opción del selector.
- `CAMPOS_INSCRIPCION` (`server/validacion.mjs`) tampoco contiene opciones para esas dos carreras. Por lo tanto, no existen hoy valores válidos para preseleccionarlas ni para enviarlas a Google Forms.
- **Decisión:** esta migración no modifica el catálogo, las opciones, las validaciones ni las páginas. La brecha es previa al dispatcher y queda documentada para revisión de producto/catálogo académico en un cambio separado. Ambas páginas envían el mismo esquema de `fields` y conservan su `form_id` definitivo.

### 1.4 Caso especial en alcance — API propia y worker con destino a Sheets

Las **24 ubicaciones** de los tres bloques candidatos realizan un `POST /api/forms/inscripcion`. Comparten la API propia, SQLite y el worker; esta cadena de entrega se incluye en la migración sin añadir otro registro al CSV.

El código confirma que `server/worker.mjs`, mediante `server/entrega.mjs`, entrega a Apps Script y que el receptor registra la respuesta con `FormApp` en Google Forms. La hoja de Google Sheets es el destino operativo reportado; su vinculación se configura fuera del repositorio y queda por verificar en Google. El `202` de la API solo confirma el guardado en SQLite; la confirmación de Google Forms llega después al worker con el mismo `requestId` y un `responseId`.

## 2. Formularios fuera de alcance

| Punto | Ruta y componente (archivo) | Destino actual | Motivo de exclusión | Estado |
|---|---|---|---|---|
| Encuesta de egresados 2026 | `src/pages/encuestas/index.astro` + `src/pages/encuestas/_flujo.ts` + `src/pages/encuestas/_envio.ts` | `${PUBLIC_SPARK_API_URL}/surveys/public/egresados-2026/responses` (`submission_id`, `version: 1`) | Encuesta post-egreso contra Spark API; no es captación de lead ni inscripción. | Fuera de alcance |

No se detectaron enlaces a Google Forms ni envíos directos del navegador a Apps Script. Los botones/enlaces de WhatsApp y `mailto` (`WelcomeCard.astro`, `ContactSidebar.astro`) son navegación externa, no formularios.

## 3. Dominios y subdominios

- **Producción:** `une-enlinea.com` (sitio estático; el flujo legado `/api/forms/inscripcion` se conserva reservado para retiro controlado).
- **Preview:** `preview.une-enlinea.com` (CORS del dispatcher pendiente de configurar en el plan de integración).
- **Destinos de servicios:** dispatcher por configurar (`PUBLIC_DISPATCHER_URL`), Google Apps Script/Forms del flujo legado reservado, y `PUBLIC_SPARK_API_URL` (encuestas).
- **Entorno local:** los formularios usan `PUBLIC_DISPATCHER_URL`; se retiró el proxy de Vite de captación anterior.
- `PUBLIC_DISPATCHER_URL` está documentada en `.env.example` y se inyecta en el build del sitio. Sin valor, los formularios bloquean el envío sin fallback.

## 4. Componentes reutilizados e instancias

- `Form.astro` (`src/components/inscripcion/Form.astro`) — 2 páginas: `formulario-inscripcion.astro` (`variant="inscripcion"` por defecto) y `contacto/solicitarinformacion.astro` (`variant="contacto"`). Comparte validación de cliente con `@server/validacion.mjs` y etiquetas de `etiquetas.mjs`.
- `GeneralCTA.astro` (`src/components/sections/shared/GeneralCTA.astro`) — 22 instancias en páginas de inicio, acerca, oferta académica y maestrías; el `origenFormulario` queda siempre en `form_home` porque ninguna página pasa `formSource`.
- Backend reutilizado por ambos formularios: `server/api.mjs`, `server/validacion.mjs`, `server/cola.mjs`, `server/worker.mjs`, `server/entrega.mjs`, `server/db.mjs`, `server/schema.sql`, `server/apps-script/recibir-inscripcion.js`.
- `src/pages/encuestas/` — flujo de encuesta independiente (`_flujo.ts`, `_envio.ts`).

## 5. Destinos e intermediarios

**Flujo activo de los formularios migrados:** navegador → `POST ${PUBLIC_DISPATCHER_URL}/v1/submissions` → dispatcher. La sección 1 describe el estado histórico previo a la adaptación.

- **Flujo legado (reservado, fuera del camino de nuevas solicitudes):** `POST /api/forms/inscripcion` (`server/api.mjs`) → SQLite (`SQLITE_DB_PATH`) → `server/worker.mjs` → Apps Script (`GOOGLE_FORMS_SCRIPT_URL`, `GOOGLE_FORMS_SHARED_SECRET`) → Google Forms/Sheets. Se conservan código, datos históricos, trabajos pendientes y servicios para el retiro controlado; no se borró ni detuvo nada.
- `${PUBLIC_SPARK_API_URL}/surveys/public/egresados-2026/responses` — encuesta de egresados (fuera de alcance, sin cambios).
- `wa.me/3380000801` y enlaces `mailto:` — enlaces de contacto manual, no envíos de formulario. Inscripción, solicitud de información y los CTA usan el mismo número `3380000801` para la contingencia del dispatcher. El aviso y el mensaje prellenado se detallan en [WhatsApp como último recurso](dispatcher_piloto.md#43-whatsapp-como-último-recurso).

## 6. Decisiones aprobadas y pendientes

**Decisiones aprobadas:**

1. **IDs definitivos:** los **24 `form_id` del CSV** son la referencia definitiva. `form_home` se conserva como `origenFormulario` (procedencia), separado del `form_id`.
2. **Inscripción:** `une_en_linea_inscripcion` está pausado en el CSV, el navegador y el registro del dispatcher. El aviso estático no ofrece WhatsApp ni registra envíos. `une_en_linea_contacto_solicitar_informacion` sigue activo.
3. **Catálogo académico:** las inconsistencias de preselección se documentan en la sección 1.3 y no se corrige el catálogo en esta migración.
4. **Campos y normalizaciones:** se conservan los ocho campos y las validaciones existentes (`validarInscripcion`), incluido el reemplazo de «Otro» por su texto. `compromiso` sigue siendo validación local del navegador y no se envía, igual que antes.
5. **Contingencia del cliente:** ciclo máximo de 10 s con hasta dos intentos separados por 2 s; el segundo intento reenvía exactamente el mismo cuerpo y la misma clave. Solo `202` confirma. Un `503` genérico permite reintentar; `form_disabled` no. Los rechazos corregibles permiten una clave nueva. Los casos `agotado`, `definitivo`, `indisponible` y `bloqueado` ofrecen contacto manual.

**Pendientes para el plan de integración (fuera de esta adaptación local):**

- Documento rector `dispatcher-formularios-une.md` (no está en el repositorio; el contrato del cliente se tomó del plan v0.5 y se detalla en `dispatcher_piloto.md`).
- URL real del dispatcher por entorno, orígenes CORS autorizados, registro de formularios y persistencia/deduplicación reales.
- Inyección de `PUBLIC_DISPATCHER_URL` durante el build de despliegue (`deploy.sh` excluye `.env*` y solo exporta `SITE_NOINDEX`).
- Contrato del adaptador Apps Script/Forms/Sheets y convivencia/corte hacia Saeko.
- Estrategia de drenaje de colas pendientes e históricos de SQLite y retiro controlado del backend legado.

---

**Estado de Fase 1:** inventario conciliado y aprobado. La adaptación local se documenta en `dispatcher_piloto.md`.
