# Inventario de formularios — UNE en Línea

**Documento:** Fase 1 — Descubrimiento y auditoría
**Estado:** Pendiente de revisión y aprobación (no autoriza implementación)
**Fecha:** 2026-12-15
**Repositorio:** `une_en_linea` (Astro 5.17.1 + servidor Node propio en `server/`)
**Dominio de producción:** `une-enlinea.com`
**Rama de trabajo:** `migracion_receptor_formularios`
**Documentos de referencia:** `Plan_Ejecucion_Dispatcher_Formularios_UNE.md` (operativo), `dispatcher-formularios-une.md` (rector, pendiente en el repositorio)

> Auditoría de solo lectura. No se modificó código de envío. Los `form_id` son **propuestas** y no están aprobados. No se incluyen credenciales, datos reales ni tokens.

## 0. Resumen

**Objetivo de la migración:** incorporar de forma progresiva los formularios de captación de UNE en Línea al **dispatcher global** (`POST /v1/submissions`). El alcance incluye inscripción, contacto y CTA, aunque su entrega actual pasa por una API propia y Google Forms, con Google Sheets como destino operativo reportado.

No existe aún código de integración con el dispatcher en este repositorio. Los formularios de captación envían a una API del mismo origen y el servidor Node hace la entrega posterior.

Flujo actual:

1. Navegador → `POST /api/forms/inscripcion` (mismo origen).
2. `server/api.mjs` valida (`server/validacion.mjs`), aplica rate limit y encola el envío en SQLite (`server/schema.sql`, `server/cola.mjs`).
3. Respuesta `202` con `{ success: true, queued: true, requestId }`.
4. `server/worker.mjs` toma el trabajo pendiente y envía `{ secret, requestId, data }` a Google Apps Script (`GOOGLE_FORMS_SCRIPT_URL`, `GOOGLE_FORMS_SHARED_SECRET`); Apps Script deduplica por `requestId` y escribe en Google Forms.

En desarrollo, `astro.config.mjs` proxya `/api/forms/inscripcion` a `http://127.0.0.1:${API_PORT || 4322}`; en producción se resuelve con el servidor Node detrás de nginx.

Se detectaron **3 bloques candidatos a migración** (inscripción, solicitud de información y CTA compartido), con **24 ubicaciones** en total. La encuesta de egresados 2026 queda fuera de alcance.

## 1. Formularios candidatos a migración

### 1.1 Formularios principales

| form_id propuesto | Sitio/dominio | Ruta y componente (archivo) | Páginas/variantes donde aparece | Campos enviados (`fields`) | Valores fijos | Destino actual / intermediarios | Éxito, error y redirección | Estado | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `une_en_linea_inscripcion` | une-enlinea.com | `src/components/inscripcion/Form.astro` | `src/pages/formulario-inscripcion.astro` (`<Form />`) | `origenFormulario`, `rutaProcedencia`, `nombres`, `programaAcademico`, `telefonoContacto`, `correo`, `edad`, `mediosSeleccionados[]` | `origenFormulario` = `inscripcion` (prop `variant` por defecto); `rutaProcedencia` = ruta actual | `/api/forms/inscripcion` → SQLite → worker → Apps Script → Google Forms | ok (`response.ok && result.success===true`)→`/contacto/gracias`; error→mensaje en `#estado-inscripcion`; timeout 35 s | Activo | `compromiso` es validación local y **no se envía**. |
| `une_en_linea_contacto_solicitar_informacion` | une-enlinea.com | `src/components/inscripcion/Form.astro` | `src/pages/contacto/solicitarinformacion.astro` (`<Form variant="contacto" />`) | ídem | `origenFormulario` = `contacto` | ídem | ídem | Activo | Instancia de `Form.astro` con prop `variant="contacto"`; los campos son los mismos. |

### 1.2 CTA reutilizado — `GeneralCTA.astro`

`src/components/sections/shared/GeneralCTA.astro` recibe `formSource` (por defecto `"form_home"`) y `programa` (opcional). Envía `origenFormulario`, `rutaProcedencia`, `nombres`, `programaAcademico`, `telefonoContacto`, `correo`, `edad` y `mediosSeleccionados[]` (la opción `__otro__` se sustituye por el texto capturado). Destino: `POST /api/forms/inscripcion` → SQLite → worker → Apps Script → Google Forms. Éxito: mensaje de confirmación y redirección a `/contacto/gracias/?source=${formSource}`; 400 con `fields` → mensaje de campos; 429 → aviso; otros errores/timeout/sin conexión → mensaje y reintento por WhatsApp (`3380000801`); `AbortSignal.timeout`.

**Decisión:** migrar las 22 instancias como un solo bloque, con `une_en_linea_cta` como `form_id` propuesto. Al activar la migración del componente compartido, todas sus instancias seguirán el mismo flujo y conservarán `rutaProcedencia` para identificar la página de cada envío. Actualmente ninguna página pasa `formSource` ni `programa`: todas envían `origenFormulario: "form_home"`, y el programa preseleccionado depende de `programaPorPagina`.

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

### 1.3 Caso especial en alcance — API propia y worker con destino a Sheets

Las **24 ubicaciones** de los tres bloques candidatos realizan un `POST /api/forms/inscripcion`. Comparten la API propia, SQLite y el worker; esta cadena de entrega se incluye en la migración sin añadir otro registro al CSV.

El código confirma que `server/worker.mjs`, mediante `server/entrega.mjs`, entrega a Apps Script y que el receptor registra la respuesta con `FormApp` en Google Forms. La hoja de Google Sheets es el destino operativo reportado; su vinculación se configura fuera del repositorio y queda por verificar en Google. El `202` de la API solo confirma el guardado en SQLite; la confirmación de Google Forms llega después al worker con el mismo `requestId` y un `responseId`.

## 2. Formularios fuera de alcance

| Punto | Ruta y componente (archivo) | Destino actual | Motivo de exclusión | Estado |
|---|---|---|---|---|
| Encuesta de egresados 2026 | `src/pages/encuestas/index.astro` + `src/pages/encuestas/_flujo.ts` + `src/pages/encuestas/_envio.ts` | `${PUBLIC_SPARK_API_URL}/surveys/public/egresados-2026/responses` (`submission_id`, `version: 1`) | Encuesta post-egreso contra Spark API; no es captación de lead ni inscripción. | Fuera de alcance |

No se detectaron enlaces a Google Forms ni envíos directos del navegador a Apps Script. Los botones/enlaces de WhatsApp y `mailto` (`WelcomeCard.astro`, `ContactSidebar.astro`) son navegación externa, no formularios.

## 3. Dominios y subdominios

- **Producción:** `une-enlinea.com` (sitio estático + `/api/forms/inscripcion` en el mismo origen vía nginx).
- **Preview:** `preview.une-enlinea.com` (confirmar configuración de API/worker en el entorno).
- **Destinos de servicios:** Google Apps Script (`script.google.com`, solo desde el servidor), Google Forms (destino final vía Apps Script) y `PUBLIC_SPARK_API_URL` (encuestas).
- **Entorno local:** proxy de Vite `/api/forms/inscripcion` → `http://127.0.0.1:${API_PORT || 4322}`.
- No existe `PUBLIC_DISPATCHER_URL` en `.env.example` ni en la configuración.

## 4. Componentes reutilizados e instancias

- `Form.astro` (`src/components/inscripcion/Form.astro`) — 2 páginas: `formulario-inscripcion.astro` (`variant="inscripcion"` por defecto) y `contacto/solicitarinformacion.astro` (`variant="contacto"`). Comparte validación de cliente con `@server/validacion.mjs` y etiquetas de `etiquetas.mjs`.
- `GeneralCTA.astro` (`src/components/sections/shared/GeneralCTA.astro`) — 22 instancias en páginas de inicio, acerca, oferta académica y maestrías; el `origenFormulario` queda siempre en `form_home` porque ninguna página pasa `formSource`.
- Backend reutilizado por ambos formularios: `server/api.mjs`, `server/validacion.mjs`, `server/cola.mjs`, `server/worker.mjs`, `server/entrega.mjs`, `server/db.mjs`, `server/schema.sql`, `server/apps-script/recibir-inscripcion.js`.
- `src/pages/encuestas/` — flujo de encuesta independiente (`_flujo.ts`, `_envio.ts`).

## 5. Destinos e intermediarios detectados

- `POST /api/forms/inscripcion` — API propia (`server/api.mjs`); todos los formularios en alcance.
- SQLite (`SQLITE_DB_PATH`, `server/schema.sql`) — cola persistente; genera un `requestId` por solicitud aceptada y lo conserva en los reintentos del worker.
- Google Apps Script (`GOOGLE_FORMS_SCRIPT_URL`, secreto `GOOGLE_FORMS_SHARED_SECRET`) — `server/worker.mjs` entrega `{ secret, requestId, data }`; Apps Script deduplica por `requestId` y escribe a Google Forms.
- `${PUBLIC_SPARK_API_URL}/surveys/public/egresados-2026/responses` — encuesta de egresados (fuera de alcance).
- `wa.me/3380000801` y enlaces `mailto:` — fallback/enlaces, no envíos de formulario.

## 6. Dudas, bloqueos y riesgos

1. **Procedencia del CTA compartido.** Al migrar el bloque, verificar desde páginas distintas que todos los envíos utilicen el mismo `form_id` y que `rutaProcedencia` conserve la ruta real de cada página.
2. **Transición del flujo con API propia y worker.** Definir dónde se integra el dispatcher y si Sheets seguirá recibiendo una copia. Antes del corte, verificar la hoja vinculada y definir cómo completar las solicitudes que queden en SQLite. Preservar el `requestId` de cada trabajo en los reintentos y acordar su uso como `idempotency_key` si el worker envía al dispatcher.
3. **Contrato de éxito del cliente.** `Form.astro` y `GeneralCTA.astro` exigen `response.ok && result.success === true` para considerar éxito; un `202` con otro body se trataría como error. Confirmar el body del dispatcher o adaptar los clientes en la iteración correspondiente.
4. **Entorno y documentación pendiente.** Falta el documento rector `dispatcher-formularios-une.md`; no hay `PUBLIC_DISPATCHER_URL`, ni confirmación de URL, registro de formularios o CORS del dispatcher. El servidor Node/worker necesita variables y despliegue propios que deben considerarse en la migración.
5. **Payload compartido y `compromiso`.** `Form.astro` y `GeneralCTA.astro` envían los mismos campos a la API; cambian los valores de origen y procedencia. `compromiso` solo se valida en el navegador en `Form.astro`. Confirmar el mapeo de `fields` y si `compromiso` debe persistirse durante la migración.
6. **Programas sin preselección.** `programaPorPagina` no incluye `ingenieria_desarrollo_sistemas_digitales` ni `maestria_mercadotecnia_digital`; en esas páginas el campo `programaAcademico` queda vacío inicialmente. Revisar si es un hueco funcional a corregir al migrar.
7. **Encuesta de egresados.** Usa Spark API con `submission_id` y `version`; queda fuera del dispatcher de formularios salvo indicación contraria del producto.
8. **Alcance de la inscripción.** El plan operativo contemplaba "deshabilitar" inscripción/visitas; por decisión del cliente la inscripción **se migra** al dispatcher global. Este inventario sustituye ese criterio previo para UNE en Línea.

---

**Criterio de salida de Fase 1:** este inventario debe revisarse y aprobarse antes de definir `form_id` definitivos e implementar. No se migró ningún envío.
