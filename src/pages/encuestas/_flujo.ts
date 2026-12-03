import { etapas, pantallas, type Respuestas } from "./_cuestionario";
import { enviarRespuestas, prepararEnvio } from "./_envio";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const bienvenida = document.querySelector<HTMLElement>("#bienvenida")!;
const consentimiento =
  document.querySelector<HTMLInputElement>("#consentimiento")!;
const inicio = document.querySelector<HTMLFormElement>("#bienvenida-encuesta")!;
const cuestionario = document.querySelector<HTMLElement>("#cuestionario")!;
const final = document.querySelector<HTMLElement>("#final-encuesta")!;
const progreso = document.querySelector<HTMLElement>("#progreso-encuesta")!;
const rellenoGlobal = progreso.querySelector<HTMLElement>(
  "[data-relleno-global]",
)!;
const nombreEtapa = document.querySelector<HTMLElement>("#etapa-nombre")!;
const numeroEtapa = document.querySelector<HTMLElement>("#etapa-numero")!;
const mensajeFinal = document.querySelector<HTMLElement>("#mensaje-final")!;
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
      if (tipo === "texto" || tipo === "abierta") {
        const control = controles[0];
        control.setCustomValidity(
          !opcional && control.value && !control.value.trim()
            ? "Escribe una respuesta."
            : "",
        );
      }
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
  final.hidden = false;
  for (const { formulario } of formularios) {
    formulario.hidden = true;
    formulario.reset();
  }
  mensajeFinal.textContent = elegible
    ? "Recibimos tus respuestas. Gracias por ayudarnos a mejorar la experiencia de UNE en Línea."
    : "Esta encuesta está dirigida a egresadas y egresados que ya concluyeron sus materias. Gracias por tu interés en participar.";
  enfocar(final);
}

inicio.addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (!consentimiento.checked) return;
  mostrar(0, sincronizar());
});

function validarPantalla(indice: number, respuestas: Respuestas) {
  const pantalla = formularios[indice];
  const pregunta = pantalla.preguntas.find(({ id, opcional, grupo, controles }) =>
    !grupo.disabled && ((!opcional && !respuestas[id]?.length) || controles.some((control) => !control.validity.valid)),
  );
  if (!pregunta) return true;
  if (posicion !== indice) mostrar(indice, respuestas);
  pantalla.error.textContent = `Revisa tu respuesta: ${pregunta.titulo}`;
  pregunta.controles.find((control) => !control.disabled)?.focus();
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
