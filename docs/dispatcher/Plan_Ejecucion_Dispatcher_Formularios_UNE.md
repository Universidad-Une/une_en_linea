# Plan de ejecución — Dispatcher de formularios UNE

**Estado:** Propuesta operativa v0.1  
**Documento rector:** `dispatcher-formularios-une.md`  
**Estrategia:** ejecución incremental por sitio y repositorio; sin migración masiva simultánea.

## 1. Objetivo y alcance

Migrar progresivamente los formularios que generan leads desde su integración actual hacia `POST /v1/submissions` del dispatcher. El dispatcher guardará primero cada solicitud y, en la configuración inicial `ODOO`, entregará posteriormente el lead a la integración existente de Odoo. La integración con Saeko queda fuera de esta fase.

Sitios previstos, en orden operativo propuesto:

1. UNE — sitio principal.
2. UNE en Línea — sitio correspondiente.
3. Landings de licenciaturas — incluyendo las diferentes páginas, modalidades y componentes reutilizados.

Cada sitio se considera una **iteración autónoma**: inventario, aprobación del inventario, implementación, preview, validación y despliegue. No propagar automáticamente cambios de una iteración a otra.

## 2. Reglas para los agentes

1. **El primer paso siempre es auditar el repositorio completo del sitio seleccionado** e identificar *todos* los formularios y mecanismos que transmitan información: `<form>`, handlers `submit`, `fetch`, `axios`, `XMLHttpRequest`, `FormData`, acciones de Astro, endpoints internos, scripts de terceros, modales, CTA, integraciones con Apps Script y componentes reutilizados.
2. **No editar código durante la auditoría.** Entregar el inventario y el mapa de flujos antes de proponer cambios.
3. No asumir que todo envío genera leads ni que todos usan `createleads`: clasificar por finalidad y destino. Conservar fuera de la migración los envíos no pertenecientes al alcance, documentando su razón.
4. Registrar rutas de archivo y componentes concretos, páginas donde aparecen, campos efectivos del payload, valores predeterminados, validaciones, destinos actuales, comportamiento de error y redirección.
5. Si un componente se reutiliza con distintos `formSource`, distinguir cada origen funcional y asignar un `form_id` único y estable cuando corresponda. No deducir unicidad solo del nombre del archivo.
6. **Solicitar revisión del inventario y de los identificadores antes de implementar.** Los IDs deben ser consistentes con el registro de formularios del dispatcher.
7. Migrar sobre una rama específica, sin reestructuras visuales ni cambios funcionales no vinculados al envío.
8. Un `202 Accepted` confirma recepción persistida, **no entrega completada al CRM**. No presentar éxito por otros códigos.
9. No incluir credenciales, datos reales de contacto, tokens ni registros personales en documentos, commits o evidencia de pruebas.
10. Registrar hallazgos no documentados y bloqueos; no inventar contratos de API ni configuraciones del dispatcher.

## 3. Ciclo de ejecución por sitio

### Fase 1 — Descubrimiento y auditoría (obligatoria, sin modificaciones)

- Confirmar repositorio, framework, dominio de producción y dominios de preview.
- Buscar todos los puntos de captura/envío y seguir sus llamadas hasta el destino real, incluyendo intermediarios internos.
- Identificar instancias compartidas, formularios condicionales y variantes por ruta, carrera, modalidad o CTA.
- Documentar para cada formulario campos enviados, campos fijos, campos opcionales, transformación de datos, validación, destino, éxito/error, WhatsApp y página de gracias.
- Marcar estado: `Activo`, `Deshabilitar` (visita e inscripción, si existen), `Fuera de alcance` o `Por confirmar`.
- Revisar si Apps Script u otro servicio externo forma parte del flujo; describirlo sin asumir que debe eliminarse.

**Entregable:** `docs/dispatcher/01_inventario_formularios.md` con la tabla del apartado 4 y un resumen de dependencias.

**Criterio de salida:** inventario revisado; no quedan formularios de envío conocidos sin clasificación.

### Fase 2 — Contrato y preparación

- Definir `form_id` único y persistente por origen funcional; reutilizar `formSource` únicamente si es realmente único.
- Entregar al responsable del dispatcher la lista de formularios y esquemas de `fields`, y lista de orígenes autorizados (producción y preview).
- Acordar qué formularios quedan habilitados o deshabilitados.
- Confirmar URL del dispatcher y disponibilidad real de preview; usar `PUBLIC_DISPATCHER_URL` si se mantiene la propuesta del documento.
- Verificar compatibilidad de CORS, contrato y validaciones del dispatcher antes de probar integración.

**Entregable:** inventario aprobado, mapeo de IDs, lista de dominios y dependencias externas.

**Criterio de salida:** formularios registrados y entorno de pruebas disponible o, en su defecto, bloqueo explícito documentado.

### Fase 3 — Implementación aislada

- Crear una rama específica, por ejemplo `feat/dispatcher-formularios`.
- Mantener el objeto de datos original dentro de `fields`, sin renombrar ni eliminar campos existentes.
- Enviar `form_id`, `idempotency_key` y `fields` mediante `POST ${PUBLIC_DISPATCHER_URL}/v1/submissions`.
- Generar una clave por instancia de formulario y **reutilizarla** para doble clic o reintentos de la misma intención de registro; no crearla dentro de cada `submit`.
- Tras un envío confirmado, generar una clave nueva solo si se inicia efectivamente un registro distinto. Preservar la clave ante errores o respuestas ambiguas.
- Conservar validaciones, UX, estados de carga y redirecciones; mostrar confirmación únicamente con HTTP `202`.
- Tratar `400`, `429`, `500`, `503`, errores CORS, timeout y respuestas no JSON; preservar el recurso existente de WhatsApp cuando aplique.
- No cambiar aún los destinatarios a Saeko ni introducir UTM fuera del alcance acordado.

**Entregable:** cambios acotados en rama, lista de archivos modificados y correspondencia contra inventario.

**Criterio de salida:** cada formulario dentro de alcance tiene el nuevo contrato de envío sin regresiones locales identificadas.

### Fase 4 — Pruebas de preview

- Integrar la rama de trabajo a la rama de preview **cuando el dispatcher esté disponible en ese entorno**.
- Probar todos los formularios activos, incluidas variantes y modales, con datos ficticios identificables.
- Confirmar respuesta `202`, almacenamiento en dispatcher y **entrega final a Odoo** como verificaciones separadas.
- Verificar doble clic, reintento con misma clave y ausencia de duplicados; revisar también el procesamiento diferido para evitar duplicaciones en CRM.
- Simular errores de validación, servicio indisponible, desconexión, CORS y límite de frecuencia según los medios disponibles.
- Validar comportamiento de formularios de visita/inscripción deshabilitados y páginas de gracias.
- Revisar que los dominios de preview estén autorizados.

**Entregable:** `docs/dispatcher/02_validacion_preview.md`, con casos, resultado y evidencias no sensibles.

**Criterio de salida:** casos críticos superados; fallas o limitaciones documentadas y aceptadas antes del despliegue.

### Fase 5 — Despliegue y cierre de iteración

- Merge a `main` solo después de validar la ruta completa con configuración `ODOO`.
- Comprobar funcionamiento real en el dominio del sitio y verificar recepción y entrega de leads de prueba controlados.
- Mantener preparado un rollback de la rama/cambio específico; evitar que un fallo del dispatcher deje el sitio sin mecanismo de recuperación.
- Cerrar inventario con estado final y registrar fecha, commit/PR, dominios, responsables, excepciones y resultados.
- Pasar al siguiente sitio; **repetir desde Fase 1**, aunque se reutilicen patrones o utilidades de código.

**Entregable:** `docs/dispatcher/03_cierre_migracion.md`.

## 4. Plantilla obligatoria del inventario

| form_id propuesto | Sitio/dominio | Ruta y componente (archivo) | Páginas/variantes donde aparece | Campos enviados (`fields`) | Valores fijos | Destino actual / intermediarios | Éxito, error y redirección | Estado | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| Por auditar | Por auditar | Por auditar | Por auditar | Por auditar | Por auditar | Por auditar | Por auditar | Por confirmar | Sin suposiciones |

Agregar al final del inventario:

- Lista de **dominios y subdominios** de producción/preview que originan solicitudes.
- Lista de **componentes reutilizados** y sus instancias (`formSource` o equivalente).
- Lista de **destinos e intermediarios** detectados (`createleads`, Apps Script, endpoints propios, otros).
- Lista de **formulario(s) fuera de alcance** y razón de exclusión.
- **Dudas/bloqueos** para resolver antes de implementar.

## 5. Particularidades a revisar por sitio

### UNE principal

Auditar todos los formularios del sitio, incluidos los que aparezcan en páginas internas, encabezados, pie de página, modales o componentes compartidos. Confirmar en el código si realmente envían a `intranet/api/createleads`; no darlo por hecho solo por la guía.

### UNE en Línea

Revisar rutas y componentes propios, formularios de consulta y variantes de oferta académica. Comprobar el uso y la procedencia de los valores fijos y de los campos de origen. No alterar el flujo de éxito ni la página de gracias que exista en este repositorio.

### Landings de licenciaturas

Revisar las instancias por licenciatura, modalidad, CTA, modal y descarga. Localizar los flujos asociados a Google Apps Script/Forms, si permanecen, y determinar si generan leads sujetos al dispatcher o atienden otro proceso. Examinar los campos `origenFormulario` y `rutaProcedencia` cuando existan; mantener su semántica. No asumir que una instancia compartida equivale a un único `form_id`.

> Estas son prioridades de auditoría derivadas del contexto técnico conocido de los proyectos; su presencia efectiva y ruta exacta deben verificarse en cada repositorio.

## 6. Dependencias y decisiones pendientes

- Confirmación del dominio definitivo del dispatcher (el documento propone tentativamente `https://dispatcher.universidad-une.com`).
- Disponibilidad de servicio, base de datos, registro de formularios y orígenes CORS autorizados en preview.
- Confirmación de contrato y reglas para cada `form_id` por el responsable del dispatcher.
- Confirmación del tratamiento de visitas e inscripciones que deban deshabilitarse.
- Estrategia de rollback y comprobación separada de persistencia y entrega a Odoo.
- Integración Saeko y envío de UTM: **fuera de esta fase**, conforme al documento rector.

## 7. Instrucción reutilizable para iniciar cada iteración con un agente

> Trabajaremos exclusivamente sobre el repositorio de **[SITIO]**. Usa `dispatcher-formularios-une.md` como especificación y `Plan_Ejecucion_Dispatcher_Formularios_UNE.md` como plan operativo. **Inicia solo con la Fase 1, sin editar archivos.** Inspecciona todo el código y localiza cada formulario o mecanismo que envíe información, incluyendo componentes compartidos, modales, distintas rutas, handlers, APIs internas y terceros. Sigue los flujos hasta su destino efectivo. Clasifica los formularios entre leads a migrar, deshabilitar, fuera de alcance o pendientes de aclarar. Genera `docs/dispatcher/01_inventario_formularios.md` con rutas reales, instancias, payloads efectivos, valores fijos, destinos, estados y errores. Propón `form_id` únicos sin darlos por aprobados. Incluye dominios, dependencias, dudas y riesgos. **Detente al finalizar el inventario y solicita su revisión; no migres todavía ningún envío.**
