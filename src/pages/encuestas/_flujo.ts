import { etapas, pantallas, type Respuestas } from "./_cuestionario";
import { enviarRespuestas, prepararEnvio } from "./_envio";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const bienvenida = document.querySelector<HTMLElement>("#bienvenida")!;
const consentimiento =
  document.querySelector<HTMLInputElement>("#consentimiento")!;
const errorConsentimiento =
  document.querySelector<HTMLElement>("#consentimiento-error")!;
const inicio = document.querySelector<HTMLFormElement>("#bienvenida-encuesta")!;
const cuestionario = document.querySelector<HTMLElement>("#cuestionario")!;
const final = document.querySelector<HTMLElement>("#final-encuesta")!;
const progreso = document.querySelector<HTMLElement>("#progreso-encuesta")!;
const rellenoGlobal = progreso.querySelector<HTMLElement>(
  "[data-relleno-global]",
)!;
const nombreEtapa = document.querySelector<HTMLElement>("#etapa-nombre")!;
const numeroEtapa = document.querySelector<HTMLElement>("#etapa-numero")!;
const gracias = document.querySelector<HTMLElement>("#gracias-encuesta")!;
const panel = document.querySelector<HTMLElement>("#panel-encuesta")!;
const contenido = document.querySelector<HTMLElement>("#contenido-encuesta")!;
const indicadores = document.querySelectorAll<HTMLElement>("[data-etapa]");

const formularios = pantallas.map((pantalla) => {
  const formulario = cuestionario.querySelector<HTMLFormElement>(
    `[data-pantalla="${pantalla.id}"]`,
  )!;
  const preguntas = pantalla.preguntas.map((pregunta) => {
    const grupo = formulario.querySelector<HTMLFieldSetElement>(
      `[data-pregunta="${pregunta.id}"]`,
    )!;
    const controles = Array.from(
      grupo.querySelectorAll<Control>("input, select, textarea"),
    );
    return {
      ...pregunta,
      grupo,
      controles,
      contador: grupo.querySelector<HTMLElement>("[data-contador]"),
      error: grupo.querySelector<HTMLElement>("[data-error-pregunta]"),
    };
  });
  return {
    ...pantalla,
    preguntas,
    formulario,
    error: formulario.querySelector<HTMLElement>("[data-error]")!,
    estado: formulario.querySelector<HTMLElement>("[data-estado]")!,
  };
});

let posicion = -1;
let enviando = false;

function actualizarMultiple(
  controles: HTMLInputElement[],
  opcional: boolean,
  limite?: number,
  exclusiva?: number,
  contador?: HTMLElement | null,
) {
  const total = controles.filter((control) => control.checked).length;
  for (const [i, control] of controles.entries()) {
    control.disabled =
      !control.checked &&
      limite !== undefined &&
      total >= limite &&
      i !== exclusiva;
  }
  const texto = limite
    ? `${total} de ${limite} seleccionadas`
    : `${total} seleccionadas`;
  if (contador && contador.textContent !== texto) contador.textContent = texto;
}

function sincronizar(): Respuestas {
  const respuestas: Respuestas = {};
  for (const pantalla of formularios) {
    if (pantalla.cuando && !pantalla.cuando(respuestas)) continue;
    for (const {
      id,
      tipo,
      grupo,
      controles,
      cuando,
      contador,
      limite,
      exclusiva,
      opcional,
    } of pantalla.preguntas) {
      const aplica = !cuando || cuando(respuestas);
      grupo.hidden = grupo.disabled = !aplica;
      if (!aplica) continue;

      if (tipo === "multiple")
        actualizarMultiple(
          controles as HTMLInputElement[],
          !!opcional,
          limite,
          exclusiva,
          contador,
        );
      respuestas[id] = controles
        .filter(
          (control) =>
            !(control instanceof HTMLInputElement) ||
            !["checkbox", "radio"].includes(control.type) ||
            control.checked,
        )
        .map((control) => control.value.trim())
        .filter(Boolean);
    }
  }
  return respuestas;
}

type PreguntaFlujo = (typeof formularios)[number]["preguntas"][number];

function mensajeValidacion(
  pregunta: PreguntaFlujo,
  respuestas: Respuestas,
): string | null {
  if (pregunta.grupo.disabled) return null;
  const invalido = pregunta.controles.find(
    (control) => !control.disabled && !control.validity.valid,
  );
  if (invalido) {
    const { badInput, rangeUnderflow, rangeOverflow, stepMismatch, tooLong } = invalido.validity;
    if (badInput) return "Ingresa un número válido.";
    if (rangeUnderflow || rangeOverflow) {
      const min = invalido.getAttribute("min");
      const max = invalido.getAttribute("max");
      if (min && max)
        return `Ingresa ${pregunta.id === "A3_anio" ? "un año" : "un número"} entre ${min} y ${max}.`;
      if (rangeUnderflow) return `Ingresa un número de ${min} o más.`;
      return `Ingresa un número de ${max} o menos.`;
    }
    if (stepMismatch) return "Ingresa un número entero.";
    if (tooLong) return "Acorta tu respuesta.";
    return "Corrige el valor ingresado.";
  }
  if (pregunta.opcional || respuestas[pregunta.id]?.length) return null;
  switch (pregunta.id) {
    case "A1":
      return "Selecciona el programa que cursaste.";
    case "A2":
      return "Elige Sí o No.";
    case "A3_anio":
      return "Escribe tu año de egreso.";
    case "A3_periodo":
      return "Selecciona tu periodo de egreso.";
  }
  switch (pregunta.tipo) {
    case "multiple":
      return "Selecciona al menos una opción.";
    case "numero":
      return "Ingresa un número.";
    case "texto":
    case "abierta":
      return "Escribe tu respuesta.";
    default:
      return "Selecciona una opción.";
  }
}

function marcarPregunta(pregunta: PreguntaFlujo, mensaje: string) {
  pregunta.grupo.setAttribute("aria-invalid", "true");
  for (const control of pregunta.controles)
    if (!control.disabled) control.setAttribute("aria-invalid", "true");
  if (pregunta.error) {
    const texto = pregunta.error.querySelector<HTMLElement>("[data-error-texto]");
    if (texto) texto.textContent = mensaje;
    pregunta.error.hidden = false;
  }
}

function limpiarPregunta(pregunta: PreguntaFlujo) {
  pregunta.grupo.removeAttribute("aria-invalid");
  for (const control of pregunta.controles)
    control.removeAttribute("aria-invalid");
  if (pregunta.error) {
    const texto = pregunta.error.querySelector<HTMLElement>("[data-error-texto]");
    if (texto) texto.textContent = "";
    pregunta.error.hidden = true;
  }
}

function limpiarPantalla(pantalla: (typeof formularios)[number]) {
  for (const pregunta of pantalla.preguntas) limpiarPregunta(pregunta);
}

function enfocar(contenedor: HTMLElement) {
  contenedor
    .querySelector<HTMLElement>("h1, h2")
    ?.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "instant" });
}

function actualizarChips(
  etapa: number,
  indice: number,
  respuestas: Respuestas,
) {
  for (const indicador of indicadores) {
    const numero = Number(indicador.dataset.etapa);
    if (numero === etapa) indicador.setAttribute("aria-current", "step");
    else indicador.removeAttribute("aria-current");

    const aplicables = formularios.filter(
      (pantalla) =>
        pantalla.etapa === numero && pantalla.cuando?.(respuestas) !== false,
    );
    const completada =
      numero === 0
        ? indice >= 0
        : aplicables.length > 0 &&
          aplicables.every(
            (pantalla) => formularios.indexOf(pantalla) < indice,
          );
    indicador.toggleAttribute(
      "data-completada",
      completada && numero !== etapa,
    );
  }
}

function actualizarProgreso(etapa: number, texto: string) {
  const avance = etapa / etapas.length;
  const porcentaje = `${Math.round(avance * 100)}%`;
  nombreEtapa.textContent = texto;
  numeroEtapa.textContent = porcentaje;
  progreso.setAttribute("aria-valuenow", String(etapa));
  progreso.setAttribute("aria-valuetext", `${texto}: ${porcentaje}`);
  rellenoGlobal.style.transform = `scaleX(${avance})`;
}

function mostrar(indice: number, respuestas: Respuestas) {
  posicion = indice;
  bienvenida.hidden = indice !== -1;
  cuestionario.hidden = indice < 0;
  for (const [i, pantalla] of formularios.entries())
    pantalla.formulario.hidden = i !== indice;

  if (indice === -1) {
    actualizarProgreso(0, "Bienvenida");
    actualizarChips(0, indice, respuestas);
    enfocar(bienvenida);
    return;
  }
  const { etapa, formulario } = formularios[indice];
  formularios[indice].error.textContent = "";
  limpiarPantalla(formularios[indice]);
  actualizarProgreso(
    etapa,
    `${etapa} de ${etapas.length} · ${etapas[etapa - 1]}`,
  );
  actualizarChips(etapa, indice, respuestas);
  enfocar(formulario);
}

function terminar(elegible: boolean, respuestas: Respuestas) {
  actualizarChips(-1, posicion + 1, respuestas);
  actualizarProgreso(
    elegible ? etapas.length : formularios[posicion].etapa,
    elegible ? "Encuesta completada" : "Encuesta finalizada",
  );
  posicion = -2;
  bienvenida.hidden = cuestionario.hidden = true;
  for (const { formulario } of formularios) {
    formulario.hidden = true;
    formulario.reset();
  }
  if (!elegible) {
    final.hidden = false;
    enfocar(final);
    return;
  }

  const entrevista = respuestas.I7?.includes("0") ? "si" : "no";
  for (const tarjeta of gracias.querySelectorAll<HTMLElement>("[data-entrevista]"))
    tarjeta.hidden = tarjeta.dataset.entrevista !== entrevista;
  panel.hidden = contenido.hidden = true;
  gracias.hidden = false;
  enfocar(gracias);
}

consentimiento.addEventListener("change", () => {
  consentimiento.removeAttribute("aria-invalid");
  errorConsentimiento.hidden = true;
});

inicio.addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (!consentimiento.checked) {
    consentimiento.setAttribute("aria-invalid", "true");
    errorConsentimiento.hidden = false;
    consentimiento.focus();
    return;
  }
  consentimiento.removeAttribute("aria-invalid");
  errorConsentimiento.hidden = true;
  mostrar(0, sincronizar());
});

function validarPantalla(indice: number, respuestas: Respuestas) {
  const pantalla = formularios[indice];
  if (posicion !== indice) mostrar(indice, respuestas);
  let primera: PreguntaFlujo | undefined;
  for (const pregunta of pantalla.preguntas) {
    const mensaje = mensajeValidacion(pregunta, respuestas);
    if (mensaje) {
      marcarPregunta(pregunta, mensaje);
      primera ??= pregunta;
    } else limpiarPregunta(pregunta);
  }
  if (!primera) return true;
  primera.controles.find((control) => !control.disabled)?.focus();
  return false;
}

async function finalizarEnvio(respuestas: Respuestas) {
  const { formulario, estado, error } = formularios[posicion];
  const botones = formulario.querySelectorAll<HTMLButtonElement>("button");
  const controles = formulario.querySelector<HTMLElement>("[data-controles]")!;
  enviando = true;
  controles.inert = true;
  botones.forEach((boton) => (boton.disabled = true));
  estado.textContent = "Enviando tus respuestas…";
  try {
    await enviarRespuestas(prepararEnvio(respuestas));
    terminar(true, respuestas);
  } catch (fallo) {
    error.textContent = fallo instanceof Error ? fallo.message : "No se pudo confirmar el envío. Vuelve a intentar.";
  } finally {
    enviando = false;
    controles.inert = false;
    botones.forEach((boton) => (boton.disabled = false));
    estado.textContent = "";
  }
}

for (const [indice, { formulario, preguntas }] of formularios.entries()) {
  const actualizar = (evento: Event) => {
    const control = evento.target;
    if (
      control instanceof HTMLInputElement &&
      control.type === "checkbox" &&
      control.checked
    ) {
      const pregunta = preguntas.find(({ id }) => id === control.name);
      if (pregunta?.tipo === "multiple") {
        const opciones = pregunta.controles as HTMLInputElement[];
        if (pregunta.exclusiva !== undefined) {
          const exclusiva = opciones[pregunta.exclusiva];
          if (control === exclusiva) {
            for (const opcion of opciones)
              if (opcion !== control) opcion.checked = false;
          } else {
            exclusiva.checked = false;
          }
        }
        if (
          pregunta.limite &&
          opciones.filter((opcion) => opcion.checked).length > pregunta.limite
        )
          control.checked = false;
      }
    }
    sincronizar();
    const origen = evento.target;
    if (origen instanceof HTMLElement) {
      const editada = origen.closest<HTMLElement>("[data-pregunta]")?.dataset
        .pregunta;
      const pregunta = preguntas.find(({ id }) => id === editada);
      if (pregunta) limpiarPregunta(pregunta);
    }
  };
  formulario.addEventListener("input", actualizar);
  formulario.querySelector("[data-anterior]")?.addEventListener("click", () => {
    if (indice !== posicion || enviando) return;
    const respuestas = sincronizar();
    let anterior = indice - 1;
    while (
      anterior >= 0 &&
      formularios[anterior].cuando?.(respuestas) === false
    )
      anterior--;
    mostrar(anterior, respuestas);
  });
  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    if (indice !== posicion || enviando) return;
    const respuestas = sincronizar();
    formularios[indice].error.textContent = "";
    if (!validarPantalla(indice, respuestas)) return;

    if (respuestas.A4?.includes("3")) {
      terminar(false, respuestas);
      return;
    }

    let siguiente = indice + 1;
    while (
      siguiente < formularios.length &&
      formularios[siguiente].cuando?.(respuestas) === false
    )
      siguiente++;
    if (siguiente === formularios.length) {
      for (const [i, pantalla] of formularios.entries()) {
        if (pantalla.cuando?.(respuestas) !== false && !validarPantalla(i, respuestas)) return;
      }
      void finalizarEnvio(respuestas);
    } else mostrar(siguiente, respuestas);
  });
}

sincronizar();
inicio.querySelector<HTMLButtonElement>("button[type=submit]")!.disabled =
  false;
