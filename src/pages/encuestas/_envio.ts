import type { Respuestas } from "./_cuestionario";

const api = import.meta.env.PUBLIC_SPARK_API_URL?.trim() ||
  (import.meta.env.DEV ? "http://127.0.0.1:8001" : "");
const ruta = "/surveys/public/egresados-2026/responses";
const errorRed = "No pudimos confirmar el envío. Tus respuestas siguen en esta página. Vuelve a intentar.";
let ultimoEnvio: { respuestas: string; id: string } | undefined;

export function prepararEnvio(answers: Respuestas) {
  const respuestas = JSON.stringify(answers);
  if (ultimoEnvio?.respuestas !== respuestas) {
    ultimoEnvio = { respuestas, id: crypto.randomUUID() };
  }
  return { version: 1, submission_id: ultimoEnvio.id, answers };
}

export async function enviarRespuestas(envio: ReturnType<typeof prepararEnvio>) {
  if (!api) throw new Error("La encuesta no está disponible para recibir respuestas por el momento.");
  let respuesta: Response;
  try {
    respuesta = await fetch(`${api.replace(/\/+$/, "")}${ruta}`, {
      method: "POST",
      credentials: "omit",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(envio),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error(errorRed);
  }

  if (respuesta.status === 422) throw new Error("No pudimos validar tus respuestas. Revísalas antes de volver a enviar.");
  if (respuesta.status === 429) throw new Error("Espera un minuto antes de volver a intentar. Tus respuestas siguen en esta página.");
  if (respuesta.status === 404) throw new Error("La versión de la encuesta no está disponible por el momento.");
  if (respuesta.status === 409) throw new Error("No se pudo confirmar este envío porque su identificador ya se usó. Tus respuestas siguen en esta página.");
  if (respuesta.status !== 200 && respuesta.status !== 201) throw new Error(errorRed);

  const confirmacion: unknown = await respuesta.json().catch(() => null);
  if (typeof confirmacion !== "object" || !confirmacion || !("received" in confirmacion) || confirmacion.received !== true) {
    throw new Error(errorRed);
  }
}
