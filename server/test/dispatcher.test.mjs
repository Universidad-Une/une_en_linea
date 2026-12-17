import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FORM_ID_INSCRIPCION,
  FORM_ID_CONTACTO,
  FORM_IDS_CTA_POR_RUTA,
  clasificarStatus,
  construirEnlaceWhatsApp,
  construirEnvelope,
  construirMensajeWhatsApp,
  crearClienteDispatcher,
  mensajeErrorComun,
  permiteContactoWhatsApp,
  normalizarRuta,
  resolverFormIdCta,
} from "../../src/lib/dispatcher_formularios.mjs";

test("inscripción pausada no genera clave ni peticiones", async () => {
  const cliente = crearClienteDispatcher({
    formId: FORM_ID_INSCRIPCION, url: "https://dispatcher.ejemplo.test",
    generarUuid: () => assert.fail("generó UUID"), fetchImpl: () => assert.fail("llamó a fetch"),
  });
  assert.equal((await cliente.enviar({})).estado, "pausado");
  assert.equal(permiteContactoWhatsApp("pausado"), false);
});

test("un rechazo en el reintento no autoriza una clave nueva tras timeout", async () => {
  let claves = 0;
  const cuerpos = [];
  const { cliente } = crearClientePrueba({
    generarUuid: () => `uuid-${++claves}`,
    fetchImpl: async (_url, init) => {
      cuerpos.push(init.body);
      if (cuerpos.length === 1) throw new DOMException("timeout", "TimeoutError");
      return respuesta(400, { error: "validation_error" });
    },
  });
  assert.equal((await cliente.enviar(DATOS)).estado, "agotado");
  assert.equal((await cliente.enviar({ ...DATOS, nombres: "Nombre editado" })).estado, "agotado");
  assert.equal(claves, 1);
  assert.equal(cuerpos.length, 2);
  assert.equal(cuerpos[0], cuerpos[1]);
});

const DATOS = {
  origenFormulario: "form_home",
  rutaProcedencia: "/",
  nombres: "Persona Ficticia",
  programaAcademico: "Lic. en derecho",
  telefonoContacto: "0000000000",
  correo: "prueba@ejemplo.test",
  edad: "25 - 34",
  mediosSeleccionados: ["Facebook"],
};

function respuesta(status, cuerpo = {}, headers = {}) {
  const sinCuerpo = status === 204 || status === 205 || status === 304;
  return new Response(sinCuerpo ? null : JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function crearReloj() {
  let tiempo = 0;
  const esperas = [];
  return {
    get tiempo() {
      return tiempo;
    },
    get esperas() {
      return esperas;
    },
    ahora: () => tiempo,
    avanzar(ms) {
      tiempo += ms;
    },
    esperar: async (ms) => {
      esperas.push(ms);
      tiempo += ms;
    },
  };
}

function crearClientePrueba({
  fetchImpl,
  reloj = crearReloj(),
  generarUuid = () => "uuid-prueba",
  maxTotalMs,
  maxIntentos,
  esperaMs,
} = {}) {
  const timeouts = [];
  const cliente = crearClienteDispatcher({
    url: "https://dispatcher.ejemplo.test",
    formId: FORM_ID_CONTACTO,
    generarUuid,
    fetchImpl,
    ahora: reloj.ahora,
    esperar: reloj.esperar,
    crearSignal: (ms) => {
      timeouts.push(ms);
      return new AbortController().signal;
    },
    ...(maxTotalMs !== undefined ? { maxTotalMs } : {}),
    ...(maxIntentos !== undefined ? { maxIntentos } : {}),
    ...(esperaMs !== undefined ? { esperaMs } : {}),
  });
  return { cliente, reloj, timeouts };
}

test("matriz de 22 CTA usa un form_id por ruta", () => {
  assert.equal(Object.keys(FORM_IDS_CTA_POR_RUTA).length, 22);
  assert.equal(new Set(Object.values(FORM_IDS_CTA_POR_RUTA)).size, 22);
  assert.equal(resolverFormIdCta("/"), "une_en_linea_cta_home");
  assert.equal(
    resolverFormIdCta("/acerca/admisiones/"),
    "une_en_linea_cta_admisiones",
  );
  assert.equal(
    resolverFormIdCta(
      "/oferta-academica/maestrias/maestria_mercadotecnia_digital/?x=1",
    ),
    "une_en_linea_cta_maestria_mercadotecnia_digital",
  );
  assert.equal(resolverFormIdCta("/ruta-no-registrada"), "");
});

test("normalizarRuta conserva la raíz y elimina query, hash y barras finales", () => {
  assert.equal(normalizarRuta(""), "/");
  assert.equal(normalizarRuta("/"), "/");
  assert.equal(normalizarRuta("/acerca/apoyos///"), "/acerca/apoyos");
  assert.equal(normalizarRuta("acerca/apoyos?origen=x#y"), "/acerca/apoyos");
});

test("el envelope tiene form_id, idempotency_key y fields", () => {
  assert.deepEqual(construirEnvelope("form_x", "uuid-1", DATOS), {
    form_id: "form_x",
    idempotency_key: "uuid-1",
    fields: DATOS,
  });
});

test("clasificarStatus separa confirmación, corrección, indisponibilidad, transitorio y definitivo", () => {
  assert.equal(clasificarStatus(202), "confirmado");
  assert.equal(clasificarStatus(400, "validation_error"), "corregible");
  assert.equal(clasificarStatus(400), "definitivo");
  assert.equal(clasificarStatus(422), "corregible");
  assert.equal(clasificarStatus(503, "form_disabled"), "indisponible");
  for (const status of [408, 425, 429, 500, 502, 503, 504]) {
    assert.equal(clasificarStatus(status), "transitorio", `status ${status}`);
  }
  for (const status of [200, 201, 301, 401, 403, 404, 409, 501]) {
    assert.equal(clasificarStatus(status), "definitivo", `status ${status}`);
  }
});

test("la clave se genera al crear el cliente y HTTP 202 confirma sin repetir", async () => {
  const llamadas = [];
  const { cliente, timeouts } = crearClientePrueba({
    generarUuid: () => "uuid-inicial",
    fetchImpl: async (url, init) => {
      llamadas.push({ url, init });
      return respuesta(202, { status: "accepted" });
    },
  });

  assert.equal(cliente.claveActual, "uuid-inicial");
  assert.equal(cliente.estado, "inicial");
  const resultado = await cliente.enviar(DATOS);
  assert.equal(resultado.estado, "confirmado");
  assert.equal(cliente.estado, "confirmado");
  assert.equal(cliente.enCurso, false);
  assert.equal(cliente.tieneEnvioPendiente, false);
  assert.equal(llamadas.length, 1);
  assert.deepEqual(timeouts, [4000]);
  assert.equal(
    llamadas[0].url,
    "https://dispatcher.ejemplo.test/v1/submissions",
  );
  assert.equal(llamadas[0].init.method, "POST");
  assert.equal(llamadas[0].init.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(llamadas[0].init.body), {
    form_id: FORM_ID_CONTACTO,
    idempotency_key: "uuid-inicial",
    fields: DATOS,
  });

  const repetido = await cliente.enviar(DATOS);
  assert.equal(repetido.estado, "confirmado");
  assert.equal(llamadas.length, 1);
});

test("2xx distinto de 202 es definitivo y no se reintenta", async () => {
  for (const status of [200, 201, 204]) {
    let llamadas = 0;
    const reloj = crearReloj();
    const { cliente } = crearClientePrueba({
      reloj,
      fetchImpl: async () => {
        llamadas++;
        return respuesta(status, { ok: true });
      },
    });

    const resultado = await cliente.enviar(DATOS);
    assert.equal(resultado.estado, "definitivo", `status ${status}`);
    assert.equal(resultado.status, status);
    assert.equal(llamadas, 1);
    assert.deepEqual(reloj.esperas, []);
    assert.equal(cliente.estado, "definitivo");
    assert.deepEqual(cliente.fieldsPendientes, DATOS);

    const repetido = await cliente.enviar(DATOS);
    assert.equal(repetido.estado, "definitivo");
    assert.equal(llamadas, 1);
  }
});

test("401, 403, 404 y 409 son definitivos y no se reintentan", async () => {
  for (const status of [401, 403, 404, 409]) {
    let llamadas = 0;
    const reloj = crearReloj();
    const { cliente } = crearClientePrueba({
      reloj,
      fetchImpl: async () => {
        llamadas++;
        return respuesta(status, { message: "definitivo" });
      },
    });

    const resultado = await cliente.enviar(DATOS);
    assert.equal(resultado.estado, "definitivo", `status ${status}`);
    assert.equal(resultado.status, status);
    assert.equal(llamadas, 1);
    assert.deepEqual(reloj.esperas, []);
    assert.equal(cliente.estado, "definitivo");
  }
});

test("400 de validación y 422 limpian el pendiente y el siguiente envío usa clave nueva", async () => {
  for (const status of [400, 422]) {
    let secuencia = 0;
    const cuerpos = [];
    const { cliente } = crearClientePrueba({
      generarUuid: () => `uuid-${++secuencia}`,
      fetchImpl: async (_url, init) => {
        cuerpos.push(JSON.parse(init.body));
        if (cuerpos.length === 1) {
          return respuesta(status, {
            ...(status === 400 ? { code: "invalid_fields" } : {}),
            fields: { correo: "INVALID_EMAIL" },
            message: "datos inválidos",
          });
        }
        return respuesta(202, { status: "accepted" });
      },
    });

    const resultado = await cliente.enviar(DATOS);
    assert.equal(resultado.estado, "corregible", `status ${status}`);
    assert.equal(resultado.status, status);
    assert.deepEqual(resultado.fields, { correo: "INVALID_EMAIL" });
    assert.equal(cliente.tieneEnvioPendiente, false);
    assert.equal(cliente.claveActual, "uuid-2");
    assert.equal(cliente.estado, "inicial");

    const corregido = { ...DATOS, correo: "corregido@ejemplo.test" };
    const segundo = await cliente.enviar(corregido);
    assert.equal(segundo.estado, "confirmado");
    assert.equal(cuerpos.length, 2);
    assert.equal(cuerpos[0].idempotency_key, "uuid-1");
    assert.equal(cuerpos[1].idempotency_key, "uuid-2");
    assert.deepEqual(cuerpos[1].fields, corregido);
  }
});

for (const status of [408, 425, 429, 500, 502, 503, 504]) {
  test(`HTTP ${status} reintenta una vez con el mismo cuerpo y la misma clave`, async () => {
    let llamadas = 0;
    const cuerpos = [];
    const reloj = crearReloj();
    const { cliente, timeouts } = crearClientePrueba({
      reloj,
      generarUuid: () => "uuid-fija",
      fetchImpl: async (_url, init) => {
        llamadas++;
        reloj.avanzar(500);
        cuerpos.push(JSON.parse(init.body));
        if (llamadas === 1) {
          return respuesta(status, { message: "temporal" });
        }
        return respuesta(202, { status: "accepted" });
      },
    });

    const resultado = await cliente.enviar(DATOS);
    assert.equal(resultado.estado, "confirmado");
    assert.equal(llamadas, 2);
    assert.deepEqual(reloj.esperas, [2000]);
    assert.deepEqual(timeouts, [4000, 4000]);
    assert.equal(cuerpos.length, 2);
    assert.deepEqual(cuerpos[0], cuerpos[1]);
    assert.equal(cuerpos[0].idempotency_key, "uuid-fija");
  });
}

test("dos fallos transitorios agotan el ciclo tras dos intentos con la misma solicitud", async () => {
  let llamadas = 0;
  const cuerpos = [];
  const reloj = crearReloj();
  const { cliente } = crearClientePrueba({
    reloj,
    generarUuid: () => "uuid-fija",
    fetchImpl: async (_url, init) => {
      llamadas++;
      reloj.avanzar(200);
      cuerpos.push(JSON.parse(init.body));
      return respuesta(500, { message: "caído" });
    },
  });

  const resultado = await cliente.enviar(DATOS);
  assert.equal(resultado.estado, "agotado");
  assert.equal(resultado.status, 500);
  assert.equal(llamadas, 2);
  assert.deepEqual(reloj.esperas, [2000]);
  assert.deepEqual(cuerpos[0], cuerpos[1]);
  assert.equal(cliente.estado, "agotado");
  assert.deepEqual(cliente.fieldsPendientes, DATOS);
  assert.match(mensajeErrorComun(resultado), /No pudimos confirmar el envío/);

  const cambiado = await cliente.enviar({
    ...DATOS,
    nombres: "Otro Nombre",
  });
  assert.equal(cambiado.estado, "agotado");
  assert.equal(llamadas, 2);
});

test("red y timeout reintentan una vez y luego agotan el ciclo", async () => {
  for (const nombre of ["TypeError", "TimeoutError"]) {
    let llamadas = 0;
    const reloj = crearReloj();
    const { cliente, timeouts } = crearClientePrueba({
      reloj,
      fetchImpl: async () => {
        llamadas++;
        const error = new Error("fallo simulado");
        error.name = nombre;
        throw error;
      },
    });

    const resultado = await cliente.enviar(DATOS);
    assert.equal(resultado.estado, "agotado", nombre);
    assert.equal(
      resultado.codigo,
      nombre === "TimeoutError" ? "TIMEOUT" : "RED",
    );
    assert.equal(llamadas, 2);
    assert.deepEqual(reloj.esperas, [2000]);
    assert.deepEqual(timeouts, [4000, 4000]);
    assert.equal(cliente.estado, "agotado");
  }
});

test("el timeout del segundo intento se limita al tiempo restante", async () => {
  let llamadas = 0;
  const reloj = crearReloj();
  const { cliente, timeouts } = crearClientePrueba({
    reloj,
    fetchImpl: async () => {
      llamadas++;
      if (llamadas === 1) {
        reloj.avanzar(6500);
        return respuesta(502, { message: "bad gateway" });
      }
      return respuesta(202, { status: "accepted" });
    },
  });

  const resultado = await cliente.enviar(DATOS);
  assert.equal(resultado.estado, "confirmado");
  assert.deepEqual(timeouts, [4000, 1500]);
  assert.deepEqual(reloj.esperas, [2000]);
});

test("no inicia segundo intento si quedan menos de 1 s útiles", async () => {
  let llamadas = 0;
  const reloj = crearReloj();
  const { cliente } = crearClientePrueba({
    reloj,
    fetchImpl: async () => {
      llamadas++;
      reloj.avanzar(9500);
      return respuesta(500, { message: "error" });
    },
  });

  const resultado = await cliente.enviar(DATOS);
  assert.equal(resultado.estado, "agotado");
  assert.equal(resultado.codigo, "TIEMPO_AGOTADO");
  assert.equal(llamadas, 1);
  assert.deepEqual(reloj.esperas, []);
  assert.equal(cliente.estado, "agotado");
});

test("Retry-After mayor que la espera disponible agota el ciclo sin segundo intento", async () => {
  let llamadas = 0;
  const reloj = crearReloj();
  const { cliente } = crearClientePrueba({
    reloj,
    fetchImpl: async () => {
      llamadas++;
      return respuesta(
        429,
        { message: "espera" },
        { "Retry-After": "60" },
      );
    },
  });

  const resultado = await cliente.enviar(DATOS);
  assert.equal(resultado.estado, "agotado");
  assert.equal(resultado.codigo, "TIEMPO_AGOTADO");
  assert.equal(llamadas, 1);
  assert.deepEqual(reloj.esperas, []);
});

test("Retry-After dentro de la espera permite el reintento", async () => {
  let llamadas = 0;
  const reloj = crearReloj();
  const { cliente } = crearClientePrueba({
    reloj,
    fetchImpl: async () => {
      llamadas++;
      if (llamadas === 1) {
        return respuesta(429, {}, { "Retry-After": "1" });
      }
      return respuesta(202, { status: "accepted" });
    },
  });

  const resultado = await cliente.enviar(DATOS);
  assert.equal(resultado.estado, "confirmado");
  assert.deepEqual(reloj.esperas, [2000]);
});

test("form_disabled marca indisponible con contacto, sin reintento ni más envíos", async () => {
  let llamadas = 0;
  const reloj = crearReloj();
  const { cliente } = crearClientePrueba({
    reloj,
    fetchImpl: async () => {
      llamadas++;
      return respuesta(503, { error: { code: "form_disabled" } });
    },
  });

  const resultado = await cliente.enviar(DATOS);
  assert.equal(resultado.estado, "indisponible");
  assert.equal(resultado.status, 503);
  assert.equal(resultado.codigoDispatcher, "form_disabled");
  assert.equal(permiteContactoWhatsApp(resultado.estado), true);
  assert.deepEqual(cliente.fieldsPendientes, DATOS);
  assert.equal(llamadas, 1);
  assert.deepEqual(reloj.esperas, []);
  assert.equal(cliente.estado, "indisponible");
  assert.match(
    mensajeErrorComun(resultado),
    /no está disponible temporalmente/,
  );

  const repetido = await cliente.enviar(DATOS);
  assert.equal(repetido.estado, "indisponible");
  assert.equal(llamadas, 1);
});

test("400 de configuración o sin código mantiene el envío original y permite contacto", async () => {
  for (const cuerpo of [{ error: "invalid_form_id" }, { fields: { correo: "ERROR" } }]) {
    let llamadas = 0;
    const { cliente, reloj } = crearClientePrueba({
      fetchImpl: async () => {
        llamadas++;
        return respuesta(400, cuerpo);
      },
    });
    const claveOriginal = cliente.claveActual;
    const resultado = await cliente.enviar(DATOS);
    assert.equal(resultado.estado, "definitivo");
    assert.equal(resultado.codigoDispatcher, cuerpo.error ?? "");
    assert.equal(permiteContactoWhatsApp(resultado.estado), true);
    assert.equal(cliente.claveActual, claveOriginal);
    assert.deepEqual(cliente.fieldsPendientes, DATOS);
    assert.equal((await cliente.enviar({ ...DATOS, nombres: "Editado" })).estado, "definitivo");
    assert.equal(llamadas, 1);
    assert.deepEqual(reloj.esperas, []);
  }
});

test("503 genérico repetido termina agotado con contacto y no como trámite deshabilitado", async () => {
  const cuerpos = [];
  const { cliente, reloj } = crearClientePrueba({
    fetchImpl: async (_url, init) => {
      cuerpos.push(init.body);
      return new Response("<h1>Servicio no disponible</h1>", { status: 503 });
    },
  });
  const resultado = await cliente.enviar(DATOS);
  assert.equal(resultado.estado, "agotado");
  assert.equal(resultado.status, 503);
  assert.equal(permiteContactoWhatsApp(resultado.estado), true);
  assert.match(mensajeErrorComun(resultado), /No pudimos confirmar el envío/);
  assert.deepEqual(reloj.esperas, [2000]);
  assert.equal(cuerpos.length, 2);
  assert.equal(cuerpos[0], cuerpos[1]);
});

test("sin URL o sin form_id se bloquea sin llamar a fetch", async () => {
  let llamadas = 0;
  const fetchFalso = async () => {
    llamadas++;
    return respuesta(202);
  };

  const sinUrl = crearClienteDispatcher({
    url: "",
    formId: FORM_ID_CONTACTO,
    fetchImpl: fetchFalso,
  });
  const sinConfiguracion = await sinUrl.enviar(DATOS);
  assert.equal(sinConfiguracion.estado, "bloqueado");
  assert.equal(permiteContactoWhatsApp(sinConfiguracion.estado), true);

  const sinFormId = crearClienteDispatcher({
    url: "https://dispatcher.ejemplo.test",
    formId: "",
    fetchImpl: fetchFalso,
  });
  assert.equal((await sinFormId.enviar(DATOS)).estado, "bloqueado");
  assert.equal(llamadas, 0);
});

test("bloquea envíos concurrentes mientras hay una petición en curso", async () => {
  let liberar;
  let llamadas = 0;
  const cuerpos = [];
  const { cliente } = crearClientePrueba({
    fetchImpl: (_url, init) => {
      llamadas++;
      cuerpos.push(JSON.parse(init.body));
      return new Promise((resolve) => {
        liberar = () => resolve(respuesta(202, { status: "accepted" }));
      });
    },
  });

  const enCurso = cliente.enviar(DATOS);
  const concurrente = await cliente.enviar({
    ...DATOS,
    nombres: "Otro Nombre",
  });
  assert.equal(concurrente.estado, "concurrente");
  assert.equal(llamadas, 1);
  assert.equal(cliente.enCurso, true);
  assert.deepEqual(cuerpos[0].fields, DATOS);

  liberar();
  assert.equal((await enCurso).estado, "confirmado");
  assert.equal(cliente.enCurso, false);
});

test("bloquea envíos concurrentes durante la espera entre intentos", async () => {
  let liberarEspera;
  let marcarEspera;
  let llamadas = 0;
  const esperas = [];
  const esperaPendiente = new Promise((resolve) => {
    liberarEspera = resolve;
  });
  const enEspera = new Promise((resolve) => {
    marcarEspera = resolve;
  });
  const reloj = {
    ahora: () => 0,
    esperar: (ms) => {
      esperas.push(ms);
      marcarEspera();
      return esperaPendiente;
    },
  };
  const { cliente } = crearClientePrueba({
    reloj,
    fetchImpl: async () => {
      llamadas++;
      if (llamadas === 1) {
        return respuesta(500, { message: "temporal" });
      }
      return respuesta(202, { status: "accepted" });
    },
  });

  const enCurso = cliente.enviar(DATOS);
  await enEspera;
  assert.equal(cliente.enCurso, true);
  assert.equal(cliente.estado, "pendiente");
  assert.deepEqual(esperas, [2000]);

  const concurrente = await cliente.enviar(DATOS);
  assert.equal(concurrente.estado, "concurrente");
  assert.equal(llamadas, 1);

  liberarEspera();
  const resultado = await enCurso;
  assert.equal(resultado.estado, "confirmado");
  assert.equal(llamadas, 2);
  assert.equal(cliente.enCurso, false);
});

test("WhatsApp usa enlace manual con mensaje prellenado sin datos personales", () => {
  const enlace = construirEnlaceWhatsApp({
    tramite: "inscripción",
    programa: "Licenciatura en Derecho",
  });
  assert.ok(enlace.startsWith("https://wa.me/3380000801?text="));
  const texto = decodeURIComponent(enlace.split("?text=")[1]);
  assert.match(texto, /no pude confirmar la recepción/);
  assert.match(texto, /Trámite: inscripción/);
  assert.match(texto, /Programa de interés: Licenciatura en Derecho/);
  assert.doesNotMatch(
    texto,
    /prueba@ejemplo\.test|0000000000|Persona Ficticia/,
  );
  assert.equal(
    construirMensajeWhatsApp(),
    "Hola, intenté enviar mi solicitud en el sitio de UNE en Línea y no pude confirmar la recepción. ¿Me pueden apoyar?",
  );
});

test("mensajeErrorComun describe indisponibilidad, agotamiento y bloqueo", () => {
  assert.match(
    mensajeErrorComun({ estado: "indisponible" }),
    /no está disponible temporalmente/,
  );
  assert.match(
    mensajeErrorComun({ estado: "agotado" }),
    /No pudimos confirmar el envío/,
  );
  assert.match(
    mensajeErrorComun({ estado: "bloqueado" }),
    /no está disponible/,
  );
  assert.match(
    mensajeErrorComun({ estado: "concurrente" }),
    /envío en curso/,
  );
});
