# Plan de ejecución — Dispatcher | UNE en Línea

**Versión:** 0.5  
**Estado:** pendiente de ejecución  
**Rama de trabajo:** independiente (`migracion_receptor_formularios`)  
**Contrato técnico:** `dispatcher-formularios-une.md`

## Objetivo

Adaptar los formularios de UNE en Línea para que envíen exclusivamente al dispatcher. Completar la implementación y validación local sin configurar ni desplegar el servicio del dispatcher.

## Alcance

| Grupo | IDs previstos | Acción |
|---|---:|---|
| Formulario de inscripción | 1 | Integrar; confirmar disponibilidad final |
| Solicitud de información | 1 | Integrar |
| CTA institucionales | 6 | Integrar |
| CTA bachillerato | 1 | Integrar |
| CTA licenciaturas | 12 | Integrar |
| CTA maestrías | 3 | Integrar |
| Encuesta de egresados | 1 | Excluir; conservar integración con Spark |

**24 IDs activos previstos y 1 excluido.** Confirmar el inventario contra el código antes de implementar. Mantener los identificadores existentes; no renombrarlos sin aprobación.

## Reglas de ejecución

- Ejecutar las fases en orden. Iniciar con una auditoría de solo lectura; presentar hallazgos y esperar aprobación antes de modificar código.
- Trabajar únicamente en el repositorio de UNE en Línea, sin modificar producción ni otros proyectos.
- Utilizar el dispatcher como receptor exclusivo. Eliminar de los formularios migrados cualquier envío directo, paralelo o de respaldo a endpoints anteriores, CRM, Apps Script o Forms.
- Configurar la URL mediante `PUBLIC_DISPATCHER_URL`; no introducir flags, selecciones de destino ni fallback al flujo anterior. Ante configuración incorrecta, bloquear el envío y mostrar error recuperable.
- Centralizar la comunicación en un helper común. Utilizar `POST /v1/submissions` con `Content-Type: application/json` y el envelope `form_id`, `idempotency_key`, `fields`.
- Preservar los datos efectivos, validaciones, experiencia del usuario y eventos de analítica. No introducir cambios ajenos a la integración, UTM nuevas ni lógica específica de Saeko.
- Generar un UUID por instancia de formulario, fuera del submit; reutilizarlo en reintentos equivalentes, incluso ante resultados ambiguos. Bloquear envíos concurrentes.
- Confirmar recepción y redirigir a éxito únicamente con HTTP `202`. Ante errores, conservar datos y permitir recuperar/reintentar; WhatsApp solo como contacto manual.
- Utilizar datos ficticios. No incluir información personal, credenciales ni tokens en código, commits o evidencias.

## Arquitectura objetivo (contexto de diseño, no tareas de integración)

```text
Formulario -> Dispatcher -> PostgreSQL -> HTTP 202
                     |
                     +-> Entrega asíncrona al destino configurado
```

| Etapa | Destino de entrega (gestionado por el dispatcher) |
|---|---|
| Inicial | Apps Script → Google Forms/Sheets |
| Convivencia | Apps Script → Google Forms/Sheets + Saeko |
| Definitiva | Saeko exclusivamente, tras validación de estabilidad y corte autorizado |

La persistencia en PostgreSQL es independiente de la entrega a los destinos. Durante la convivencia, cada destino requiere estados, confirmación y reintentos independientes. No reenviar a un destino que ya confirmó su entrega. El sitio no decide la etapa ni participa en el enrutamiento. La arquitectura y la transición de destinos aquí descritas son contexto para implementar el cliente; no autorizan configurar, validar ni desplegar el servicio real.

## Fase 1 — Auditoría y delimitación

- Localizar todos los formularios, CTA, modales, handlers y mecanismos de envío de información. Identificar rutas, componentes, variantes, IDs, payloads, campos fijos, validaciones, destinos y comportamiento de éxito/error.
- Revisar `src/components/inscripcion/Form.astro` (variantes inscripción y contacto) y `src/components/sections/shared/GeneralCTA.astro` (todas las páginas institucionales y de oferta académica). Comprobar los programas preseleccionados y distinguir los orígenes que comparten `formSource`.
- Trazar el flujo existente: `/api/forms/inscripcion` → SQLite → worker → Apps Script → Google Forms/Sheets. Identificar transformaciones, persistencia, estados de cola, reintentos, consumidores y dependencias compartidas.
- Verificar el flujo de la encuesta de egresados (Spark API) y cualquier otra integración fuera de alcance.
- Identificar los orígenes de preview y producción. Clasificar cada formulario: migrar, deshabilitar, fuera de alcance o por confirmar.

**Entregable:** `docs/dispatcher/01_inventario_formularios.md`, con inventario y mapa del flujo existente.

**Criterio de salida:** inventario completo revisado; dudas registradas. Detenerse para aprobación antes de implementar.

## Fase 2 — Preparación del contrato y transición

- Confirmar los `form_id` y esquemas de `fields`, incluidos los campos de inscripción. Mantener programas, modalidades, valores fijos y transformaciones necesarias.
- Determinar qué transformaciones ocurren en el servidor actual y cuáles deberán resolverse en el dispatcher. No trasladar al cliente reglas de entrega a destinos.
- Confirmar si inscripción debe quedar habilitada o deshabilitada temporalmente; preparar la integración en ambos casos.
- Delimitar el retiro del endpoint, SQLite y worker del flujo de nuevas solicitudes. Identificar datos históricos, cola pendiente, recursos compartidos y dependencias de Google Forms/Sheets.
- Preparar el contrato del destino Apps Script/Forms para que el dispatcher pueda mantener la entrega vigente cuando se habilite. Documentar los pendientes del backend y de Saeko sin bloquear la adaptación local si el contrato del cliente está definido.

**Criterio de salida:** contratos y transición delimitados; ninguna dependencia crítica sin identificar.

## Fase 3 — Implementación aislada

- Crear la rama independiente e implementar el helper común con URL configurable, idempotencia, bloqueo de envíos, timeout y manejo uniforme de errores.
- Integrar las variantes inscripción/contacto y los CTA de acuerdo con el inventario aprobado.
- Retirar el camino de envío anterior de los formularios migrados: ninguna nueva solicitud debe persistir o encolarse en SQLite, activar el worker ni llegar a Apps Script desde el sitio. Si se demuestra indispensable un endpoint intermediario, solicitar aprobación para un proxy transparente que no almacene, enrute ni confirme localmente.
- Conservar los datos históricos, los trabajos pendientes y los recursos compartidos. No borrar bases de datos, cancelar colas ni detener servicios de producción. Dejar documentado qué código o recursos se reservan para el retiro controlado.
- Mantener intacta la encuesta de egresados y las demás integraciones excluidas.

**Criterio de salida:** todos los formularios en alcance utilizan exclusivamente el dispatcher, sin fallback ni persistencia paralela local.

## Fase 3.1 — Validación técnica local

Ejecutar build, verificaciones del proyecto y pruebas automatizadas (Playwright o equivalente). Interceptar el endpoint del dispatcher exclusivamente en pruebas; no simular éxito en el código de aplicación.

| Caso | Resultado esperado |
|---|---|
| Build y cobertura de IDs | Compilación correcta; todas las rutas y variantes inventariadas verificadas |
| Petición saliente | POST correcto con JSON, UUID, ID y payload íntegro |
| HTTP 202 | Confirmación, redirección y evento de conversión cuando aplique |
| HTTP 200 u otro resultado no 202 | No se confirma ni redirige a éxito |
| HTTP 400, 429, 500, 503, 404, 502/504; HTML no JSON | Error controlado; datos conservados |
| Timeout, fallo de red o CORS simulado | Error recuperable; reutilización de UUID en el reintento |
| Doble clic y recarga | Una solicitud en curso por instancia; nueva clave al recargar |
| URL o ID ausente | Envío bloqueado; sin petición a otros destinos |
| Inscripción deshabilitada (503 simulado) | Mensaje de indisponibilidad; sin envío alternativo |
| Exclusividad en éxito y error | Cero peticiones al flujo anterior y cero nuevas escrituras/encolados locales |
| Flujos fuera de alcance | Sin regresiones |

Comprobar el contrato y la cobertura de cada ID; probar los casos de error por lógica compartida y las particularidades de inscripción y contacto. Registrar los comandos ejecutados, resultados efectivos y limitaciones.

**Entregable:** `docs/dispatcher/02_validacion_local.md`.

**Criterio de salida:** pruebas locales críticas aprobadas, sin regresiones ni fallback. Los mocks no acreditan persistencia, CORS, deduplicación ni entrega reales.

## Fase 4 — Cierre técnico local

- Revisar el diff, el inventario y los resultados efectivos de build y pruebas. Registrar cualquier bloqueo o pendiente sin marcarlo como resuelto.
- Preparar los cambios en la rama independiente. Subir únicamente esa rama al remoto si el usuario autoriza expresamente el push; en caso contrario, dejarla preparada y reportar su estado.
- Si se cumplen los criterios de aceptación, informar: **adaptación técnica validada localmente — pendiente de integración con el dispatcher**.
- Detener la ejecución al concluir esta fase y entregar un resumen de los cambios, pruebas y decisiones pendientes.

## Límites de ejecución (obligatorios)

Este plan autoriza únicamente la auditoría, preparación del contrato, adaptación local, validación simulada y cierre técnico de una rama independiente. Las siguientes actividades están **fuera de alcance y no constituyen tareas pendientes de este plan**:

- Configuración, implementación o despliegue del servicio real del dispatcher (Fastify, PostgreSQL, PM2, Nginx, DNS y CORS real).
- Registro de formularios en el servicio real, pruebas de persistencia, deduplicación o entrega real a Apps Script/Forms o Saeko.
- Fusión a preview, main u otras ramas de despliegue; cualquier intervención en producción.
- Drenaje o migración de colas reales, modificación o eliminación de registros históricos, detención de workers o retiro de infraestructura existente.
- Activación de la convivencia de destinos o corte definitivo a Saeko.

La integración con el servicio y cualquier intervención posterior se regirán por un plan separado y una autorización explícita. No adelantarlas, aunque se encuentre disponible el servicio.
