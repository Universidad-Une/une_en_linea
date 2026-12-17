# Dispatcher de formularios — Piloto UNE en Línea

**Rama:** `migracion_receptor_formularios`  
**Fecha:** 2026-12-16  
**Plan operativo:** `Plan_Ejecucion_Dispatcher_Formularios_UNE.md` (v0.5)  
**Inventario conciliado:** `01_inventario_formularios.md`  
**CSV de referencia:** `formularios_une_en_linea.csv`  
**Estado:** adaptación local implementada; build correcto y 79 pruebas aprobadas; validación en navegador e integración real pendientes.

> Documento de la adaptación local del cliente. No autoriza configurar servicios reales, desplegar ni modificar producción. Las pruebas usan datos ficticios y un `fetch` simulado; no acreditan CORS, persistencia, deduplicación ni entrega reales.

## 1. Decisiones aprobadas

- **IDs definitivos:** los **24 `form_id` del CSV** son la referencia definitiva, uno por ubicación.
- **Procedencia independiente:** `form_home` se conserva como valor de `origenFormulario`; no sustituye al `form_id`.
- **Inscripción:** tiene estado pausado en el registro y muestra un aviso estático en `/formulario-inscripcion`, sin campos, UUID ni WhatsApp de contingencia. La variante `contacto` y los 22 CTA siguen activos.
- **Catálogo académico:** las inconsistencias de preselección se documentan sin modificar catálogo, opciones ni páginas.
- **Campos y normalizaciones:** se conservan los ocho campos efectivos y las validaciones existentes. `compromiso` solo se valida en el navegador y no se envía, igual que antes.
- **Contingencia del cliente:** ciclo máximo de 10 s, hasta 2 intentos separados por 2 s y reutilización exacta del mismo cuerpo y la misma clave. Solo `202` confirma. Un `503` genérico es transitorio; `form_disabled` y los errores de configuración ofrecen contacto manual sin reintento. Solo los rechazos corregibles permiten usar una clave nueva.
- **Receptor exclusivo:** los formularios migrados no envían a `/api/forms/inscripcion` ni tienen fallback. Sin `PUBLIC_DISPATCHER_URL`, bloquean el envío.

## 2. Matriz de contratos (24 IDs)

Todas las rutas comparten el mismo endpoint y el mismo esquema de `fields`. La columna «Origen» es el valor de `origenFormulario`; `rutaProcedencia` es la ruta real de la página.

| # | form_id | Ruta / página | Componente / variante | Origen | Programa preseleccionado / nota |
|---:|---|---|---|---|---|
| 1 | `une_en_linea_inscripcion` | `/formulario-inscripcion` | `Form.astro` (`variant="inscripcion"`) | `inscripcion` | Pausado; no renderiza el formulario |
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

## 4. Contingencia, idempotencia y manejo de resultados

### 4.1 Ciclo de envío por submit

- La clave UUID se genera **al crear el cliente por instancia de formulario**, fuera del `submit`.
- Cada `submit` abre un ciclo con límite total de **10 s**, hasta **2 intentos** y **2 s de espera** entre intentos.
- El timeout de cada intento se calcula como `(10000 - 2000) / 2 = 4000 ms` y se limita al tiempo restante del ciclo. No se inicia un segundo intento si quedan menos de **1000 ms** útiles.
- Al iniciar el ciclo se toma una copia del contenido. Ambos intentos reenvían **exactamente el mismo cuerpo serializado** y la **misma clave**, aunque los campos del formulario cambien durante la espera.
- `enCurso` permanece activo durante la petición, la espera y el segundo intento; un segundo submit en ese periodo devuelve `concurrente` sin petición.
- Si la respuesta incluye `Retry-After` mayor que la espera disponible (2 s), el ciclo termina como `agotado` sin segundo intento.

### 4.2 Clasificación de resultados

| Resultado | Estado | Acción del cliente | ¿WhatsApp? |
|---|---|---|---|
| HTTP `202` | `confirmado` | Única confirmación; redirige a `/contacto/gracias` (Form) o `/contacto/gracias/?source=${formSource}` (CTA) | No |
| HTTP `400` con `validation_error` o `invalid_fields`; HTTP `422` | `corregible` | Muestra campos/mensaje; limpia el pendiente y usa una clave nueva en el siguiente envío corregido | No |
| HTTP `503` genérico, `408`, `425`, `429`, `500`, `502`, `504`, timeout o fallo de red | `transitorio` | Reintenta una vez a los 2 s, si el tiempo y `Retry-After` lo permiten, con el mismo cuerpo y clave | Solo si el ciclo termina en `agotado` |
| HTTP `400` o `503` con `form_disabled` | `indisponible` | Informa la indisponibilidad temporal y conserva los datos; sin reintento | Sí |
| Otros `400` (incluidos códigos de configuración, desconocidos o ausentes), `401`, `403`, `404`, `409`, otros `2xx` distintos de `202` u otro estado no clasificado | `definitivo` | No confirma ni reintenta; informa y conserva los datos y la clave | Sí |
| Sin URL o `form_id` / ruta sin ID | `bloqueado` | No realiza ninguna petición | Sí |

Notas:

- Solo se hace un segundo intento cuando el primer resultado es transitorio; nunca hay un tercer intento.
- Tras `agotado`, `definitivo` o `indisponible`, la instancia no vuelve a enviar. Recargar la página crea una instancia y una clave nuevas.
- El código se lee de `code`, `error.code` o `error` si es texto. La lista de códigos de validación para `400` es explícita y queda por cotejar con el contrato del dispatcher real. Una respuesta `503` sin código reconocible (por ejemplo, HTML de un proxy) sigue siendo transitoria.
- Solo `corregible` descarta el pendiente y genera una clave nueva dentro de la misma instancia.

### 4.3 WhatsApp como último recurso

- En inscripción y solicitud de información (`Form.astro`) se replica el aviso de `GeneralCTA.astro`: recuadro rojo al inicio del formulario, ícono de alerta, texto blanco y enlace subrayado **«Contactar por WhatsApp»**. El aviso indica que el chat se abrirá con un mensaje prellenado.
- Se muestra en `agotado`, `definitivo`, `indisponible` (`form_disabled`) o `bloqueado` (configuración ausente). No aparece durante el reintento ni ante un rechazo corregible.
- Los dos componentes usan `construirEnlaceWhatsApp` y el mismo número del CTA, **`3380000801`**, definido en `WHATSAPP_NUMERO` en `src/lib/dispatcher_formularios.mjs`. El enlace `https://wa.me/3380000801?text=...` se abre solo al pulsarlo; la persona decide si envía el borrador.
- El trámite es **inscripción** en `/formulario-inscripcion/` e **información** en `/contacto/solicitarinformacion/` y los CTA. El borrador incluye el programa seleccionado, si está disponible. No incluye nombre, teléfono, correo ni otros datos personales capturados.

Ejemplo para inscripción:

> Hola, intenté enviar mi solicitud en el sitio de UNE en Línea y no pude confirmar la recepción. Trámite: inscripción. Programa de interés: Licenciatura en Derecho. ¿Me pueden apoyar?

## 5. Implementación

| Archivo | Cambio |
|---|---|
| `src/lib/dispatcher_formularios.mjs` | Helper común: matriz ruta → `form_id`, normalización de ruta, envelope, cliente con ciclo de 10 s / 2 intentos / espera de 2 s, timeouts calculados, bloqueo de concurrencia, clasificación de estados, helpers de WhatsApp y mensajes comunes |
| `src/components/inscripcion/Form.astro` | `formId` por variante (`inscripcion` / `contacto`), `data-form-id`, éxito solo con `202` y aviso de WhatsApp con la presentación del CTA; `data-tramite` distingue el texto de cada variante |
| `src/components/sections/shared/GeneralCTA.astro` | `formId` por prop o ruta, `data-form-id`, cliente dispatcher, sin botón de reintento ilimitado, mensajes por estado y WhatsApp prellenado en `agotado`/`definitivo` |
| `.env.example` | Documenta `PUBLIC_DISPATCHER_URL` (sin valor real) |
| `server/test/dispatcher.test.mjs` | 29 pruebas unitarias del helper con `fetch`, reloj y espera simulados |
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
- Sin valor, los formularios bloquean la petición y ofrecen contacto manual.
- Para pruebas locales con un receptor ficticio, consulta la [guía de comprobación en navegador](02_validacion_local.md#comprobación-manual-en-localhost).
- **Nota de despliegue (fuera de alcance):** `deploy.sh` excluye `.env*` del build temporal y solo exporta `SITE_NOINDEX`; en el plan de integración deberá inyectarse `PUBLIC_DISPATCHER_URL` por entorno. No se modificó `deploy.sh`.

## 8. Validación local

Resultados de la validación local:

| Comando | Resultado |
|---|---|
| `npm test` | **79 pruebas aprobadas, 0 fallidas** (incluye 29 de `dispatcher.test.mjs`) |
| `npm run build` | **Correcto**; 35 páginas generadas |
| Revisión de HTML generado | **23 IDs activos** (contacto + 22 CTA); aviso estático en inscripción |
| Revisión de `src/` y `dist/` | **Sin referencias** a `/api/forms/inscripcion` |

Las pruebas cubren la clasificación por HTTP y código del dispatcher, el `503` genérico con reintento, `form_disabled` sin reintento, el contacto ante errores de configuración, y la conservación del cuerpo y la clave entre intentos. También cubren el presupuesto del ciclo, `Retry-After`, concurrencia, `202` como única confirmación y el mensaje de WhatsApp sin datos personales.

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
