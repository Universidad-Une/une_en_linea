import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FORM_ID_CONTACTO,
  FORM_ID_INSCRIPCION,
  FORM_IDS_CTA_POR_RUTA,
  construirEnvelope,
  crearClienteDispatcher,
  normalizarRuta,
  resolverFormIdCta,
} from "../../src/lib/dispatcher_formularios.mjs";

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

function respuesta(status, cuerpo = {}) {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("matriz de 22 CTA usa un form_id por ruta", () => {
  assert.equal(Object.keys(FORM_IDS_CTA_POR_RUTA).length, 22);
  assert.equal(new Set(Object.values(FORM_IDS_CTA_POR_RUTA)).size, 22);
  assert.equal(resolverFormIdCta("/"), "une_en_linea_cta_home");
  assert.equal(resolverFormIdCta("/acerca/admisiones/"), "une_en_linea_cta_admisiones");
  assert.equal(
    resolverFormIdCta("/oferta-academica/maestrias/maestria_mercadotecnia_digital/?x=1"),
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

test("la clave se genera al crear el cliente y HTTP 202 confirma", async () => {
  const llamadas = [];
  const cliente = crearClienteDispatcher({
    url: "https://dispatcher.ejemplo.test/",
    formId: FORM_ID_INSCRIPCION,
    generarUuid: () => "uuid-inicial",
    fetchImpl: async (url, init) => {
      llamadas.push({ url, init });
      return respuesta(202, { status: "accepted" });
    },
  });

  assert.equal(cliente.claveActual, "uuid-inicial");
  const resultado = await cliente.enviar(DATOS);
  assert.equal(resultado.estado, "confirmado");
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0].url, "https://dispatcher.ejemplo.test/v1/submissions");
  assert.equal(llamadas[0].init.method, "POST");
  assert.equal(llamadas[0].init.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(llamadas[0].init.body), {
    form_id: FORM_ID_INSCRIPCION,
    idempotency_key: "uuid-inicial",
    fields: DATOS,
  });

  const repetido = await cliente.enviar(DATOS);
  assert.equal(repetido.estado, "confirmado");
  assert.equal(llamadas.length, 1);
});

test("HTTP 200 no confirma y el reintento reutiliza clave y contenido original", async () => {
  let secuencia = 0;
  const cuerpos = [];
  const cliente = crearClienteDispatcher({
    url: "https://dispatcher.ejemplo.test",
    formId: FORM_ID_CONTACTO,
    generarUuid: () => `uuid-${++secuencia}`,
    fetchImpl: async (_url, init) => {
      cuerpos.push(JSON.parse(init.body));
      return respuesta(200, { ok: true });
    },
  });

  const primero = await cliente.enviar(DATOS);
  assert.equal(primero.estado, "incierto");
  assert.equal(primero.status, 200);
  assert.equal(cliente.tieneEnvioPendiente, true);
  assert.equal(cliente.claveActual, "uuid-1");

  const datosModificados = { ...DATOS, nombres: "Otro Nombre" };
  const segundo = await cliente.enviar(datosModificados);
  assert.equal(segundo.estado, "incierto");
  assert.equal(cuerpos.length, 2);
  assert.equal(cuerpos[0].idempotency_key, "uuid-1");
  assert.equal(cuerpos[1].idempotency_key, "uuid-1");
  assert.deepEqual(cuerpos[1].fields, DATOS);
  assert.equal(segundo.reutilizado, true);
});

test("HTTP 400 es rechazo definitivo y el siguiente envío usa clave nueva", async () => {
  let secuencia = 0;
  const cuerpos = [];
  const cliente = crearClienteDispatcher({
    url: "https://dispatcher.ejemplo.test",
    formId: FORM_ID_INSCRIPCION,
    generarUuid: () => `uuid-${++secuencia}`,
    fetchImpl: async (_url, init) => {
      cuerpos.push(JSON.parse(init.body));
      return respuesta(400, { fields: { correo: "INVALID_EMAIL" } });
    },
  });

  const resultado = await cliente.enviar(DATOS);
  assert.equal(resultado.estado, "rechazado");
  assert.deepEqual(resultado.fields, { correo: "INVALID_EMAIL" });
  assert.equal(cliente.tieneEnvioPendiente, false);
  assert.equal(cliente.claveActual, "uuid-2");

  const corregido = { ...DATOS, correo: "corregido@ejemplo.test" };
  await cliente.enviar(corregido);
  assert.equal(cuerpos.length, 2);
  assert.equal(cuerpos[0].idempotency_key, "uuid-1");
  assert.equal(cuerpos[1].idempotency_key, "uuid-2");
  assert.deepEqual(cuerpos[1].fields, corregido);
});

test("sin URL o sin form_id se bloquea sin llamar a fetch", async () => {
  let llamadas = 0;
  const fetchFalso = async () => {
    llamadas++;
    return respuesta(202);
  };

  const sinUrl = crearClienteDispatcher({
    url: "",
    formId: FORM_ID_INSCRIPCION,
    fetchImpl: fetchFalso,
  });
  assert.equal((await sinUrl.enviar(DATOS)).estado, "bloqueado");

  const sinFormId = crearClienteDispatcher({
    url: "https://dispatcher.ejemplo.test",
    formId: "",
    fetchImpl: fetchFalso,
  });
  assert.equal((await sinFormId.enviar(DATOS)).estado, "bloqueado");
  assert.equal(llamadas, 0);
});

test("bloquea envíos concurrentes en la misma instancia", async () => {
  let liberar;
  let llamadas = 0;
  const cliente = crearClienteDispatcher({
    url: "https://dispatcher.ejemplo.test",
    formId: FORM_ID_INSCRIPCION,
    fetchImpl: () => {
      llamadas++;
      return new Promise((resolve) => {
        liberar = () => resolve(respuesta(202));
      });
    },
  });

  const enCurso = cliente.enviar(DATOS);
  const concurrente = await cliente.enviar(DATOS);
  assert.equal(concurrente.estado, "concurrente");
  assert.equal(llamadas, 1);
  assert.equal(cliente.enCurso, true);

  liberar();
  assert.equal((await enCurso).estado, "confirmado");
  assert.equal(cliente.enCurso, false);
});

test("fallo de red y timeout son inciertos y reutilizan la misma clave", async () => {
  let secuencia = 0;
  const claves = [];
  let modo = "red";
  const cliente = crearClienteDispatcher({
    url: "https://dispatcher.ejemplo.test",
    formId: FORM_ID_INSCRIPCION,
    generarUuid: () => `uuid-${++secuencia}`,
    fetchImpl: async (_url, init) => {
      claves.push(JSON.parse(init.body).idempotency_key);
      if (modo === "red") {
        const error = new Error("sin conexión");
        error.name = "TypeError";
        throw error;
      }
      const error = new Error("timeout");
      error.name = "TimeoutError";
      throw error;
    },
  });

  const red = await cliente.enviar(DATOS);
  assert.equal(red.estado, "incierto");
  assert.equal(red.codigo, "RED");

  modo = "timeout";
  const timeout = await cliente.enviar({ ...DATOS, nombres: "Cambio" });
  assert.equal(timeout.estado, "incierto");
  assert.equal(timeout.codigo, "TIMEOUT");
  assert.deepEqual(claves, ["uuid-1", "uuid-1"]);
  assert.equal(cliente.claveActual, "uuid-1");
});

test("HTTP 503 es incierto e informa indisponibilidad temporal", async () => {
  const cliente = crearClienteDispatcher({
    url: "https://dispatcher.ejemplo.test",
    formId: FORM_ID_INSCRIPCION,
    fetchImpl: async () => respuesta(503, { message: "deshabilitado" }),
  });

  const resultado = await cliente.enviar(DATOS);
  assert.equal(resultado.estado, "incierto");
  assert.equal(resultado.status, 503);
  assert.match(
    (await import("../../src/lib/dispatcher_formularios.mjs")).mensajeErrorComun(resultado),
    /no está disponible temporalmente/,
  );
});
