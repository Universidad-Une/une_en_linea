// Cliente común del dispatcher de formularios de UNE en Línea.
// Este módulo no lee variables de entorno: la URL y el form_id se reciben al crear
// el cliente. Así puede probarse con un fetch simulado sin servicios reales.

export const FORM_ID_INSCRIPCION = "une_en_linea_inscripcion";
export const FORM_ID_CONTACTO = "une_en_linea_contacto_solicitar_informacion";

// Matriz ruta -> form_id aprobada en docs/dispatcher/dispatcher_piloto.md.
// Las rutas se normalizan sin barra final ni query; el orden no importa.
export const FORM_IDS_CTA_POR_RUTA = {
  "/": "une_en_linea_cta_home",
  "/acerca/admisiones": "une_en_linea_cta_admisiones",
  "/acerca/apoyos": "une_en_linea_cta_apoyos",
  "/acerca/modelo-educativo": "une_en_linea_cta_modelo_educativo",
  "/acerca/plataforma": "une_en_linea_cta_plataforma",
  "/acerca/preguntasfrecuentes": "une_en_linea_cta_preguntas_frecuentes",
  "/oferta-academica/bachillerato": "une_en_linea_cta_bachillerato",
  "/oferta-academica/licenciaturas/administracion": "une_en_linea_cta_lic_administracion",
  "/oferta-academica/licenciaturas/administracion_sistemas_informacion":
    "une_en_linea_cta_lic_administracion_sistemas_informacion",
  "/oferta-academica/licenciaturas/comercio_y_negocios_globales":
    "une_en_linea_cta_lic_comercio_y_negocios_globales",
  "/oferta-academica/licenciaturas/comunicacion": "une_en_linea_cta_lic_comunicacion",
  "/oferta-academica/licenciaturas/contaduria": "une_en_linea_cta_lic_contaduria",
  "/oferta-academica/licenciaturas/derecho": "une_en_linea_cta_lic_derecho",
  "/oferta-academica/licenciaturas/diseno_grafico": "une_en_linea_cta_lic_diseno_grafico",
  "/oferta-academica/licenciaturas/educacion": "une_en_linea_cta_lic_educacion",
  "/oferta-academica/licenciaturas/ingenieria_desarrollo_sistemas_digitales":
    "une_en_linea_cta_lic_ingenieria_desarrollo_sistemas_digitales",
  "/oferta-academica/licenciaturas/ingenieria_industrial":
    "une_en_linea_cta_lic_ingenieria_industrial",
  "/oferta-academica/licenciaturas/mercadotecnia": "une_en_linea_cta_lic_mercadotecnia",
  "/oferta-academica/licenciaturas/psicologia": "une_en_linea_cta_lic_psicologia",
  "/oferta-academica/maestrias/maestria_administracion_negocios":
    "une_en_linea_cta_maestria_administracion_negocios",
  "/oferta-academica/maestrias/maestria_educacion": "une_en_linea_cta_maestria_educacion",
  "/oferta-academica/maestrias/maestria_mercadotecnia_digital":
    "une_en_linea_cta_maestria_mercadotecnia_digital",
};

/** Ruta canónica: inicia con "/", sin query, hash ni barras finales. */
export function normalizarRuta(ruta) {
  const sinQuery = String(ruta ?? "").split(/[?#]/)[0].trim();
  const conBarra = sinQuery.startsWith("/") ? sinQuery : `/${sinQuery}`;
  return conBarra.length > 1 ? conBarra.replace(/\/+$/, "") : "/";
}

/** form_id aprobado para un CTA según la ruta; cadena vacía si no está registrada. */
export function resolverFormIdCta(ruta) {
  return FORM_IDS_CTA_POR_RUTA[normalizarRuta(ruta)] ?? "";
}

/** Envelope exacto de POST /v1/submissions. */
export function construirEnvelope(formId, idempotencyKey, fields) {
  return {
    form_id: formId,
    idempotency_key: idempotencyKey,
    fields,
  };
}

function copiarFields(fields) {
  return JSON.parse(JSON.stringify(fields ?? {}));
}

/**
 * Crea un cliente por instancia de formulario.
 *
 * - La clave de idempotencia se genera al crear el cliente, no dentro del submit.
 * - Bloquea envíos concurrentes.
 * - Solo HTTP 202 confirma la recepción.
 * - Un rechazo 400 es definitivo: permite corregir y usa una clave nueva.
 * - Cualquier otro resultado es incierto: conserva la clave y el contenido original
 *   y los reutiliza en el siguiente intento.
 *
 * @param {{
 *   url?: string,
 *   formId?: string,
 *   timeoutMs?: number,
 *   fetchImpl?: typeof fetch,
 *   generarUuid?: () => string,
 * }} opciones
 */
export function crearClienteDispatcher({
  url = "",
  formId = "",
  timeoutMs = 15000,
  fetchImpl = globalThis.fetch?.bind(globalThis),
  generarUuid = () => globalThis.crypto.randomUUID(),
} = {}) {
  const baseUrl = typeof url === "string" ? url.trim().replace(/\/+$/, "") : "";
  const idFormulario = typeof formId === "string" ? formId.trim() : "";
  let clave = generarUuid();
  let envioPendiente = null;
  let enCurso = false;
  let confirmado = false;

  return {
    get formId() {
      return idFormulario;
    },
    get claveActual() {
      return clave;
    },
    get enCurso() {
      return enCurso;
    },
    get tieneEnvioPendiente() {
      return envioPendiente !== null;
    },

    /**
     * @param {Record<string, string | string[]>} fields
     * @returns {Promise<{
     *   estado: "confirmado" | "rechazado" | "incierto" | "bloqueado" | "concurrente",
     *   codigo?: string,
     *   status?: number,
     *   mensaje?: string,
     *   fields?: Record<string, string> | null,
     *   reutilizado?: boolean,
     * }>}
     */
    async enviar(fields) {
      if (!baseUrl || !idFormulario || typeof fetchImpl !== "function") {
        return { estado: "bloqueado", codigo: "SIN_CONFIGURACION" };
      }
      if (enCurso) {
        return { estado: "concurrente", codigo: "ENVIO_EN_CURSO" };
      }
      if (confirmado) {
        return { estado: "confirmado", reutilizado: false };
      }

      const reutilizado = envioPendiente !== null;
      const fieldsAEnviar = reutilizado ? envioPendiente : copiarFields(fields);
      if (!reutilizado) envioPendiente = fieldsAEnviar;

      enCurso = true;
      try {
        const respuesta = await fetchImpl(`${baseUrl}/v1/submissions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(construirEnvelope(idFormulario, clave, fieldsAEnviar)),
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (respuesta.status === 202) {
          confirmado = true;
          envioPendiente = null;
          return { estado: "confirmado", status: 202, reutilizado };
        }

        const cuerpo = await respuesta.json().catch(() => null);

        if (respuesta.status === 400) {
          envioPendiente = null;
          clave = generarUuid();
          return {
            estado: "rechazado",
            codigo: "VALIDACION",
            status: 400,
            fields: cuerpo?.fields ?? null,
            mensaje: typeof cuerpo?.message === "string" ? cuerpo.message : "",
            reutilizado,
          };
        }

        return {
          estado: "incierto",
          codigo: "HTTP_NO_202",
          status: respuesta.status,
          mensaje: typeof cuerpo?.message === "string" ? cuerpo.message : "",
          reutilizado,
        };
      } catch (error) {
        const codigo =
          error?.name === "TimeoutError" || error?.name === "AbortError"
            ? "TIMEOUT"
            : "RED";
        return { estado: "incierto", codigo, reutilizado };
      } finally {
        enCurso = false;
      }
    },
  };
}

/** Mensaje común para resultados que no son confirmación ni rechazo de validación. */
export function mensajeErrorComun(resultado) {
  if (resultado?.estado === "bloqueado") {
    return "El formulario no está disponible en este momento. Intenta más tarde.";
  }
  if (resultado?.codigo === "TIMEOUT") {
    return "La conexión está tardando más de lo esperado. Tus datos se conservan; intenta de nuevo.";
  }
  if (resultado?.codigo === "RED") {
    return "No pudimos conectar con el servicio de recepción. Tus datos se conservan; intenta de nuevo.";
  }
  if (resultado?.status === 503) {
    return "El servicio de recepción no está disponible temporalmente. Tus datos se conservan; intenta de nuevo más tarde.";
  }
  if (resultado?.status === 429) {
    return "Has realizado demasiadas solicitudes. Espera un momento e intenta de nuevo.";
  }
  return "No pudimos confirmar el envío. Tus datos se conservan; intenta de nuevo.";
}
