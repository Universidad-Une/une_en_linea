// Cliente común del dispatcher de formularios de UNE en Línea.
// Este módulo no lee variables de entorno: la URL y el form_id se reciben al crear
// el cliente. Así puede probarse con un fetch simulado sin servicios reales.

export const FORM_ID_INSCRIPCION = "une_en_linea_inscripcion";
export const FORM_ID_CONTACTO = "une_en_linea_contacto_solicitar_informacion";
export const formularioPausado = (id) => id === FORM_ID_INSCRIPCION;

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

export const LIMITE_TOTAL_MS = 10000;
export const MAX_INTENTOS = 2;
export const ESPERA_ENTRE_INTENTOS_MS = 2000;
export const MIN_TIEMPO_INTENTO_MS = 1000;
export const WHATSAPP_NUMERO = "3380000801";

/** Clasificación de un resultado HTTP para decidir si se reintenta. */
export function clasificarStatus(status, codigoDispatcher = "") {
  if (status === 202) return "confirmado";
  if ((status === 400 || status === 503) && codigoDispatcher === "form_disabled") {
    return "indisponible";
  }
  if (
    status === 422 ||
    (status === 400 && ["validation_error", "invalid_fields"].includes(codigoDispatcher))
  ) return "corregible";
  if ([408, 425, 429, 500, 502, 503, 504].includes(status)) return "transitorio";
  return "definitivo";
}

function leerCodigoDispatcher(cuerpo) {
  return [cuerpo?.code, cuerpo?.error?.code, cuerpo?.error]
    .find((codigo) => typeof codigo === "string" && codigo.trim())?.trim() ?? "";
}

function codigoParaEstado(estado) {
  if (estado === "corregible") return "VALIDACION";
  if (estado === "indisponible") return "TRAMITE_INDISPONIBLE";
  if (estado === "transitorio") return "HTTP_TRANSITORIO";
  return "HTTP_DEFINITIVO";
}

function leerRetryAfter(respuesta) {
  const valor = respuesta?.headers?.get?.("Retry-After");
  if (!valor) return null;
  const segundos = Number(valor);
  if (Number.isFinite(segundos)) return Math.max(0, Math.round(segundos * 1000));
  const fecha = Date.parse(valor);
  if (Number.isFinite(fecha)) return Math.max(0, fecha - Date.now());
  return null;
}

/**
 * Crea un cliente por instancia de formulario.
 *
 * - La clave de idempotencia se genera al crear el cliente, no dentro del submit.
 * - Cada ciclo dura como máximo 10 s, con hasta dos intentos y 2 s entre ellos.
 * - El mismo cuerpo y la misma clave se reutilizan en ambos intentos.
 * - Bloquea envíos concurrentes durante todo el ciclo, incluida la espera.
 * - Solo HTTP 202 confirma la recepción.
 * - Solo un rechazo de validación permite corregir con una clave nueva.
 * - Un 503 genérico se reintenta; `form_disabled` es indisponibilidad sin reintento.
 * - Un resultado definitivo o el agotamiento del ciclo bloquean más intentos
 *   para esa solicitud; el usuario puede recargar para iniciar una nueva.
 *
 * @param {{
 *   url?: string,
 *   formId?: string,
 *   maxTotalMs?: number,
 *   maxIntentos?: number,
 *   esperaMs?: number,
 *   fetchImpl?: typeof fetch,
 *   generarUuid?: () => string,
 *   esperar?: (ms: number) => Promise<void>,
 *   ahora?: () => number,
 *   crearSignal?: (ms: number) => AbortSignal,
 * }} opciones
 */
export function crearClienteDispatcher({
  url = "",
  formId = "",
  maxTotalMs = LIMITE_TOTAL_MS,
  maxIntentos = MAX_INTENTOS,
  esperaMs = ESPERA_ENTRE_INTENTOS_MS,
  fetchImpl = globalThis.fetch?.bind(globalThis),
  generarUuid = () => globalThis.crypto.randomUUID(),
  esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms)),
  ahora = () => Date.now(),
  crearSignal = (ms) => AbortSignal.timeout(ms),
} = {}) {
  let baseUrl = "";
  try {
    const base = new URL(typeof url === "string" ? url.trim() : "");
    if (/^https?:$/.test(base.protocol) && !base.username && !base.password && !base.search && !base.hash) {
      baseUrl = base.href.replace(/\/+$/, "");
    }
  } catch {
    // Una URL inválida se trata como configuración ausente.
  }
  const idFormulario = typeof formId === "string" ? formId.trim() : "";
  const totalMs =
    Number.isFinite(maxTotalMs) && maxTotalMs > 0 ? maxTotalMs : LIMITE_TOTAL_MS;
  const intentosMax =
    Number.isInteger(maxIntentos) && maxIntentos > 0 ? maxIntentos : MAX_INTENTOS;
  const espera =
    Number.isFinite(esperaMs) && esperaMs >= 0 ? esperaMs : ESPERA_ENTRE_INTENTOS_MS;
  const timeoutPorIntentoMs = Math.max(
    MIN_TIEMPO_INTENTO_MS,
    Math.floor((totalMs - espera) / intentosMax),
  );

  let clave = formularioPausado(idFormulario) ? null : generarUuid();
  let envioPendiente = null;
  let enCurso = false;
  let confirmado = false;
  let estadoCiclo = null;

  async function ejecutarIntento(cuerpo, timeoutMs, reutilizado) {
    try {
      const respuesta = await fetchImpl(`${baseUrl}/v1/submissions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: cuerpo,
        signal: crearSignal(timeoutMs),
        redirect: "manual",
      });

      if (respuesta.status === 202) {
        return { estado: "confirmado", status: 202, reutilizado };
      }

      const cuerpoRespuesta = await respuesta.json().catch(() => null);
      const codigoDispatcher = leerCodigoDispatcher(cuerpoRespuesta);
      const estado = clasificarStatus(respuesta.status, codigoDispatcher);
      return {
        estado,
        codigo: codigoParaEstado(estado),
        codigoDispatcher,
        status: respuesta.status,
        mensaje:
          typeof cuerpoRespuesta?.message === "string"
            ? cuerpoRespuesta.message
            : "",
        fields: cuerpoRespuesta?.fields ?? (Array.isArray(cuerpoRespuesta?.details)
          ? Object.fromEntries(cuerpoRespuesta.details.filter((item) => typeof item?.field === "string" && typeof item?.message === "string").map(({ field, message }) => [field, message]))
          : null),
        retryAfterMs: leerRetryAfter(respuesta),
        reutilizado,
      };
    } catch (error) {
      const codigo =
        error?.name === "TimeoutError" || error?.name === "AbortError"
          ? "TIMEOUT"
          : "RED";
      return { estado: "transitorio", codigo, reutilizado };
    }
  }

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
    get estado() {
      if (confirmado) return "confirmado";
      if (estadoCiclo) return estadoCiclo;
      if (envioPendiente) return "pendiente";
      return "inicial";
    },
    get fieldsPendientes() {
      return envioPendiente ? copiarFields(envioPendiente) : null;
    },

    /**
     * @param {Record<string, string | string[]>} fields
     * @returns {Promise<{
     *   estado: "confirmado" | "corregible" | "indisponible" | "definitivo" |
     *     "agotado" | "bloqueado" | "concurrente",
     *   codigo?: string,
     *   codigoDispatcher?: string,
     *   status?: number,
     *   mensaje?: string,
     *   fields?: Record<string, string> | null,
     *   reutilizado?: boolean,
     * }>}
     */
    async enviar(fields) {
      if (formularioPausado(idFormulario)) return { estado: "pausado" };
      if (!baseUrl || !idFormulario || typeof fetchImpl !== "function") {
        return { estado: "bloqueado", codigo: "SIN_CONFIGURACION" };
      }
      if (enCurso) {
        return { estado: "concurrente", codigo: "ENVIO_EN_CURSO" };
      }
      if (confirmado) {
        return { estado: "confirmado", reutilizado: false };
      }
      if (estadoCiclo) {
        return {
          estado: estadoCiclo,
          codigo: "CICLO_FINALIZADO",
          reutilizado: envioPendiente !== null,
        };
      }

      const reutilizado = envioPendiente !== null;
      const fieldsAEnviar = reutilizado ? envioPendiente : copiarFields(fields);
      if (!reutilizado) envioPendiente = fieldsAEnviar;
      const cuerpo = JSON.stringify(
        construirEnvelope(idFormulario, clave, fieldsAEnviar),
      );

      enCurso = true;
      const inicio = ahora();
      let ultimo = null;

      try {
        for (let intento = 1; intento <= intentosMax; intento++) {
          const restante = totalMs - (ahora() - inicio);
          if (restante <= 0 || (intento > 1 && restante < MIN_TIEMPO_INTENTO_MS)) {
            estadoCiclo = "agotado";
            return {
              ...(ultimo ?? {}),
              estado: "agotado",
              codigo: "TIEMPO_AGOTADO",
              reutilizado,
            };
          }

          const timeout = Math.max(1, Math.min(timeoutPorIntentoMs, restante));
          ultimo = await ejecutarIntento(cuerpo, timeout, reutilizado);

          if (ultimo.estado === "confirmado") {
            confirmado = true;
            envioPendiente = null;
            return ultimo;
          }

          if (ultimo.estado === "corregible") {
            if (intento > 1) {
              estadoCiclo = "agotado";
              return { ...ultimo, estado: "agotado" };
            }
            envioPendiente = null;
            clave = generarUuid();
            return ultimo;
          }

          if (ultimo.estado === "indisponible" || ultimo.estado === "definitivo") {
            estadoCiclo = ultimo.estado;
            return ultimo;
          }

          if (intento >= intentosMax) {
            estadoCiclo = "agotado";
            return { ...ultimo, estado: "agotado" };
          }

          const restanteTrasIntento = totalMs - (ahora() - inicio);
          const esperaEfectiva = Math.max(espera, ultimo.retryAfterMs ?? 0);
          if (
            esperaEfectiva <= 0 ||
            restanteTrasIntento - esperaEfectiva < MIN_TIEMPO_INTENTO_MS
          ) {
            estadoCiclo = "agotado";
            return { ...ultimo, estado: "agotado", codigo: "TIEMPO_AGOTADO" };
          }
          await esperar(esperaEfectiva);
        }

        estadoCiclo = "agotado";
        return {
          ...(ultimo ?? {}),
          estado: "agotado",
          codigo: "SIN_RESULTADO",
          reutilizado,
        };
      } finally {
        enCurso = false;
      }
    },
  };
}

/** El contacto manual sigue disponible aunque la instancia ya no pueda enviar. */
export function permiteContactoWhatsApp(estado) {
  return ["agotado", "definitivo", "indisponible", "bloqueado"].includes(estado);
}

/** Mensaje común para resultados que no son confirmación ni rechazo de validación. */
export function mensajeErrorComun(resultado) {
  if (resultado?.estado === "bloqueado") {
    return "El formulario no está disponible en este momento. Intenta más tarde.";
  }
  if (resultado?.estado === "indisponible") {
    return "El trámite no está disponible temporalmente. Tus datos se conservan; intenta más tarde.";
  }
  if (resultado?.estado === "concurrente") {
    return "Ya hay un envío en curso. Espera a que termine.";
  }
  if (resultado?.codigo === "TIMEOUT") {
    return "La conexión está tardando más de lo esperado. Tus datos se conservan.";
  }
  if (resultado?.codigo === "RED") {
    return "No pudimos conectar con el servicio de recepción. Tus datos se conservan.";
  }
  if (resultado?.status === 429) {
    return "Has realizado demasiadas solicitudes. Tus datos se conservan.";
  }
  return "No pudimos confirmar el envío. Tus datos se conservan.";
}

/** Mensaje prellenado de WhatsApp, sin datos personales del formulario. */
export function construirMensajeWhatsApp({ tramite = "", programa = "" } = {}) {
  const partes = [
    "Hola, intenté enviar mi solicitud en el sitio de UNE en Línea y no pude confirmar la recepción.",
  ];
  if (tramite) partes.push(`Trámite: ${tramite}.`);
  if (programa) partes.push(`Programa de interés: ${programa}.`);
  partes.push("¿Me pueden apoyar?");
  return partes.join(" ");
}

export function construirEnlaceWhatsApp(opciones = {}) {
  return `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(
    construirMensajeWhatsApp(opciones),
  )}`;
}
