import { etapas, pantallas, type Respuestas } from "./_cuestionario";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const bienvenida = document.querySelector<HTMLElement>("#bienvenida")!;
const consentimiento =
  document.querySelector<HTMLInputElement>("#consentimiento")!;
const inicio = document.querySelector<HTMLFormElement>("#bienvenida-encuesta")!;
const cuestionario = document.querySelector<HTMLElement>("#cuestionario")!;
const final = document.querySelector<HTMLElement>("#final-encuesta")!;
const progreso = document.querySelector<HTMLElement>("#progreso-encuesta")!;
const rellenoGlobal = progreso.querySelector<HTMLElement>("[data-relleno-global]")!;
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
  return { ...pantalla, preguntas, formulario };
});

let posicion = -1;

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

function actualizarChips(etapa: number, indice: number, respuestas: Respuestas) {
  for (const indicador of indicadores) {
    const numero = Number(indicador.dataset.etapa);
    if (numero === etapa)
      indicador.setAttribute("aria-current", "step");
    else indicador.removeAttribute("aria-current");

    const relleno = indicador.querySelector<HTMLElement>("[data-relleno-etapa]");
    if (!relleno) continue;

    let aplicables = 0;
    let recorridas = 0;
    for (const [i, pantalla] of formularios.entries()) {
      if (pantalla.etapa !== numero || pantalla.cuando?.(respuestas) === false) continue;
      aplicables++;
      if (i < indice) recorridas++;
    }
    relleno.style.transform = `scaleX(${aplicables ? recorridas / aplicables : 0})`;
  }
}

function mostrar(indice: number, respuestas: Respuestas) {
  const veniaDeBienvenida = posicion === -1;
  posicion = indice;
  bienvenida.hidden = indice !== -1;
  cuestionario.hidden = indice < 0;
  for (const [i, pantalla] of formularios.entries())
    pantalla.formulario.hidden = i !== indice;

  if (indice === -1) {
    progreso.setAttribute("aria-valuenow", "0");
    progreso.removeAttribute("aria-valuetext");
    rellenoGlobal.style.transform = "scaleX(0)";
    actualizarChips(0, indice, respuestas);
    enfocar(bienvenida);
    return;
  }
  const { etapa, formulario } = formularios[indice];
  // Al mostrar la primera pantalla, establece el ancho inicial antes de animar.
  if (veniaDeBienvenida) rellenoGlobal.getBoundingClientRect();
  rellenoGlobal.style.transform = `scaleX(${etapa / etapas.length})`;
  progreso.setAttribute("aria-valuenow", String(etapa));
  progreso.setAttribute(
    "aria-valuetext",
    `Etapa ${etapa} de ${etapas.length}: ${etapas[etapa - 1]}`,
  );
  nombreEtapa.textContent = `${String(etapa).padStart(2, "0")} / ${etapas[etapa - 1]}`;
  numeroEtapa.textContent = `Etapa ${etapa} de ${etapas.length}`;
  actualizarChips(etapa, indice, respuestas);
  enfocar(formulario);
}

function terminar(elegible: boolean, respuestas: Respuestas) {
  actualizarChips(-1, posicion + 1, respuestas);
  posicion = -2;
  bienvenida.hidden = cuestionario.hidden = true;
  final.hidden = false;
  for (const { formulario } of formularios) {
    formulario.hidden = true;
    formulario.reset();
  }
  mensajeFinal.textContent = elegible
    ? "Tus respuestas ayudarían a mejorar la experiencia de las próximas generaciones de UNE en Línea. Completaste el prototipo y tus respuestas no se enviaron."
    : "Esta encuesta está dirigida a egresadas y egresados que ya concluyeron sus materias. Gracias por tu interés en participar.";
  enfocar(final);
}

inicio.addEventListener("submit", (evento) => {
  evento.preventDefault();
  mostrar(0, sincronizar());
});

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
    if (indice !== posicion) return;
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
    if (indice !== posicion) return;
    const respuestas = sincronizar();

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
    if (siguiente === formularios.length) terminar(true, respuestas);
    else mostrar(siguiente, respuestas);
  });
}

sincronizar();
inicio.querySelector<HTMLButtonElement>("button[type=submit]")!.disabled =
  false;
