import { ofertaEducativa } from "../../helpers/oferta_educativa.js";

export type Respuestas = Record<string, string[]>;
type Condicion = (respuestas: Respuestas) => boolean;
export type Pregunta = {
  id: string;
  titulo: string;
  tipo:
    | "radio"
    | "multiple"
    | "select"
    | "numero"
    | "texto"
    | "abierta"
    | "escala";
  opciones?: string[];
  opcional?: boolean;
  ayuda?: string;
  limite?: number;
  exclusiva?: number;
  cuando?: Condicion;
  mitad?: boolean;
  placeholder?: string;
};
type Pantalla = {
  id: string;
  etapa: number;
  titulo: string;
  descripcion?: string;
  preguntas: Pregunta[];
  cuando?: Condicion;
};

export const etapas = [
  "Tu perfil",
  "Tu punto de partida",
  "Tu actualidad laboral",
  "Tu trayectoria profesional",
  "Tus competencias",
  "Tu experiencia UNE",
  "Tu opinión",
];

const marca =
  (id: string, ...opciones: number[]): Condicion =>
  (r) =>
    opciones.some((opcion) => r[id]?.includes(String(opcion)));
const tiene =
  (id: string): Condicion =>
  (r) =>
    r[id]?.some((valor) => valor.trim()) ?? false;
const radio = (
  id: string,
  titulo: string,
  opciones: string[],
  ajustes: Partial<Pregunta> = {},
): Pregunta => ({ id, titulo, tipo: "radio", opciones, ...ajustes });
const multiple = (
  id: string,
  titulo: string,
  opciones: string[],
  ajustes: Partial<Pregunta> = {},
): Pregunta => radio(id, titulo, opciones, { tipo: "multiple", ...ajustes });
const campo = (
  id: string,
  titulo: string,
  tipo: Pregunta["tipo"],
  ajustes: Partial<Pregunta> = {},
): Pregunta => ({ id, titulo, tipo, ...ajustes });
const otro = (id: string, opcion: number) =>
  campo(`${id}_otro`, "Especifica tu respuesta", "texto", {
    cuando: marca(id, opcion),
  });
const pantalla = (
  id: string,
  etapa: number,
  titulo: string,
  preguntas: Pregunta[],
  descripcion?: string,
  cuando?: Condicion,
): Pantalla => ({ id, etapa, titulo, preguntas, descripcion, cuando });

const niveles = {
  licenciatura: "Lic. en",
  maestria: "Maestría en",
  bachillerato: "",
};
const programas = Object.values(ofertaEducativa.programas).map(
  ({ nombre, nivel }) =>
    [niveles[nivel as keyof typeof niveles], nombre].filter(Boolean).join(" "),
);
programas.push("Maestría en Mercadotecnia Digital");
const estados = [
  "Aguascalientes",
  "Baja California",
  "Baja California Sur",
  "Campeche",
  "Chiapas",
  "Chihuahua",
  "Ciudad de México",
  "Coahuila",
  "Colima",
  "Durango",
  "Estado de México",
  "Guanajuato",
  "Guerrero",
  "Hidalgo",
  "Jalisco",
  "Michoacán",
  "Morelos",
  "Nayarit",
  "Nuevo León",
  "Oaxaca",
  "Puebla",
  "Querétaro",
  "Quintana Roo",
  "San Luis Potosí",
  "Sinaloa",
  "Sonora",
  "Tabasco",
  "Tamaulipas",
  "Tlaxcala",
  "Veracruz",
  "Yucatán",
  "Zacatecas",
  "Fuera de México",
];
const siNo = ["Sí", "No"];
const ingresos = [
  "Menos de $5,000",
  "$5,000–$8,999",
  "$9,000–$12,999",
  "$13,000–$17,999",
  "$18,000–$24,999",
  "$25,000–$34,999",
  "$35,000–$49,999",
  "$50,000 o más",
  "Prefiero no responder",
];
const puestos = [
  "Operativo / auxiliar",
  "Técnico / analista / especialista",
  "Supervisión / coordinación",
  "Gerencia / jefatura de área",
  "Dirección / alta dirección",
  "Dueño(a) de negocio",
];
const tiempos = [
  "Menos de 3 meses",
  "3–6 meses",
  "7–12 meses",
  "Más de 12 meses",
];
const trabaja = marca("C1", 0, 1, 2);
const buscabaEmpleo = marca("C1", 3);
const noBusca = marca("C1", 4);
const trabajaba = marca("B1", 0, 1, 2);
const competencias = [
  "Conocimientos técnicos propios de mi área",
  "Comunicación oral y escrita",
  "Trabajo en equipo y colaboración",
  "Liderazgo y toma de decisiones",
  "Pensamiento crítico y solución de problemas",
  "Uso de herramientas digitales y software de mi área",
  "Uso de inteligencia artificial en el trabajo",
  "Análisis de datos",
  "Inglés u otro idioma",
  "Ética y responsabilidad profesional",
  "Autogestión, organización y aprendizaje autónomo",
  "Emprendimiento e innovación",
];
const servicios = [
  "Bolsa de trabajo",
  "Vinculación con empresas / ferias de empleo",
  "Prácticas profesionales",
  "Talleres de empleabilidad (CV, entrevistas)",
  "Orientación de titulación",
  "Red de egresados",
];
const valoracion = ["Nada", "Poco", "Regular", "Bien", "Muy bien"];
const utilidad = [
  "No lo usé",
  "No lo conocía",
  "Lo usé: poco útil",
  "Lo usé: útil",
  "Lo usé: muy útil",
];

export const pantallas: Pantalla[] = [
  pantalla(
    "formacion",
    1,
    "Cuéntanos sobre ti",
    [
      campo("A1", "¿Qué programa cursaste en UNE en Línea?", "select", {
        opciones: [...programas, "Otro programa"],
        placeholder: "Selecciona un programa",
        ayuda: "Selecciona el más reciente. Más adelante podrás indicar otro.",
      }),
      otro("A1", programas.length),
      radio(
        "A2",
        "¿Cursaste otro programa en UNE en Línea además del anterior?",
        ["No", "Sí"],
      ),
      campo("A2_programa", "¿Qué otro programa cursaste?", "select", {
        opciones: [...programas, "Otro programa"],
        placeholder: "Selecciona un programa",
        cuando: marca("A2", 1),
      }),
      otro("A2_programa", programas.length),
      campo("A3_anio", "Año de egreso", "numero", {
        mitad: true,
        placeholder: "Ej. 2024",
      }),
      campo("A3_periodo", "Periodo de egreso", "select", {
        opciones: ["Enero–abril", "Mayo–agosto", "Septiembre–diciembre"],
        mitad: true,
      }),
      radio("A4", "¿Cuál es tu situación respecto al título?", [
        "Titulado(a)",
        "En trámite de titulación",
        "Egresado(a) sin iniciar trámite",
        "Aún no concluyo materias",
      ]),
    ],
    "1.1 Formación académica · Comencemos con tu experiencia académica.",
  ),
  pantalla(
    "personales",
    1,
    "Datos personales",
    [
      campo("A5", "Edad", "numero", { mitad: true, placeholder: "En años" }),
      campo("A6", "Género", "select", {
        opciones: ["Mujer", "Hombre", "Otro", "Prefiero no responder"],
        mitad: true,
      }),
      campo("A7_estado", "¿En qué estado vives actualmente?", "select", {
        opciones: estados,
        mitad: true,
      }),
      campo("A7_ciudad", "Municipio o ciudad", "texto", { mitad: true }),
    ],
    "1.2 Datos personales",
  ),
  pantalla(
    "contexto",
    1,
    "Contexto y comunicación",
    [
      radio(
        "A8",
        "¿Cuál es el nivel máximo de estudios de tu madre o padre (el más alto de los dos)?",
        [
          "Primaria o menos",
          "Secundaria",
          "Preparatoria/bachillerato",
          "Licenciatura",
          "Posgrado",
          "No sé",
        ],
        { opcional: true },
      ),
      radio(
        "A9",
        "¿Por qué canal prefieres que te contactemos para futuras encuestas o eventos?",
        [
          "Correo electrónico",
          "WhatsApp",
          "Llamada telefónica",
          "Redes sociales",
          "Prefiero no ser contactado(a)",
        ],
      ),
    ],
    "1.3 Contexto y comunicación",
  ),

  pantalla(
    "antes",
    2,
    "Tu situación antes de ingresar",
    [
      radio("B1", "Cuando te inscribiste, ¿cuál era tu situación laboral?", [
        "Trabajaba de tiempo completo",
        "Trabajaba de medio tiempo o por horas",
        "Tenía negocio propio / trabajaba por mi cuenta",
        "No trabajaba, pero buscaba empleo",
        "No trabajaba ni buscaba empleo",
      ]),
      campo("B2", "¿Cuál era tu ingreso mensual neto aproximado?", "select", {
        opciones: ingresos,
        cuando: trabajaba,
      }),
      campo("B3", "¿Qué nivel tenía tu puesto?", "select", {
        opciones: [...puestos, "Profesional independiente", "Otro"],
        cuando: trabajaba,
      }),
      otro("B3", 7),
    ],
    "Piensa en el momento en que te inscribiste a UNE en Línea.",
  ),
  pantalla("motivos", 2, "Tu decisión de estudiar", [
    radio("B4", "¿Cuál fue la razón principal por la que decidiste estudiar?", [
      "Crecimiento profesional",
      "Mejor salario",
      "Obtener un título",
      "Superación personal",
      "Cambiar de profesión",
      "Otra",
    ]),
    otro("B4", 5),
    multiple(
      "B5",
      "¿Por qué elegiste estudiar en UNE en Línea y no en otra institución?",
      [
        "Precio",
        "Flexibilidad de horarios",
        "Duración del programa",
        "Modelo educativo",
        "Recomendaciones",
        "Otra",
      ],
      { limite: 2 },
    ),
    otro("B5", 5),
  ]),

  pantalla("situacion", 3, "Tu situación laboral actual", [
    radio("C1", "¿Cuál es tu situación laboral en este momento?", [
      "Trabajo como empleado(a)",
      "Trabajo por mi cuenta / tengo negocio propio",
      "Trabajo y además estudio",
      "No trabajo y estoy buscando empleo",
      "No trabajo y no estoy buscando empleo",
    ]),
  ]),
  pantalla(
    "condiciones",
    3,
    "Condiciones de tu empleo",
    [
      radio(
        "C2",
        "¿Qué tipo de relación laboral tienes en tu empleo principal?",
        [
          "Contrato por tiempo indeterminado (planta/base)",
          "Contrato temporal o por obra determinada",
          "Honorarios / freelance",
          "Sin contrato escrito",
          "Dueño(a) o socio(a) de negocio propio",
          "Servidor(a) público(a)",
        ],
      ),
      radio(
        "C3",
        "¿Tu empleo cuenta con seguridad social (IMSS, ISSSTE u otro)?",
        [...siNo, "No aplica (negocio propio sin registro)"],
      ),
      campo(
        "C4",
        "¿Cuántas horas trabajas a la semana aproximadamente?",
        "select",
        {
          opciones: ["Menos de 20", "20–34", "35–48", "Más de 48"],
          opcional: true,
        },
      ),
    ],
    undefined,
    trabaja,
  ),
  pantalla(
    "puesto",
    3,
    "Tu empresa y tu puesto",
    [
      campo(
        "C5",
        "¿En qué sector está la empresa u organización donde trabajas?",
        "select",
        {
          opciones: [
            "Educación",
            "Salud",
            "Comercio",
            "Servicios financieros",
            "Tecnología / telecomunicaciones",
            "Manufactura / industria",
            "Gobierno",
            "Turismo / hospitalidad",
            "Construcción",
            "Agropecuario",
            "Transporte / logística",
            "Medios / comunicación",
            "ONG / asociaciones",
            "Otro",
          ],
        },
      ),
      otro("C5", 13),
      campo(
        "C6",
        "¿Cuántas personas trabajan en la empresa u organización?",
        "select",
        {
          opciones: ["1–10", "11–50", "51–250", "Más de 250", "No sé"],
          ayuda: "Considera toda la organización, no solo tu área.",
        },
      ),
      campo("C7", "¿Cuál es tu puesto actual?", "texto"),
      campo("C8", "¿Qué nivel tiene tu puesto actual?", "select", {
        opciones: puestos,
      }),
      radio("C9", "¿Trabajas de forma presencial, remota o híbrida?", [
        "Presencial",
        "Remota",
        "Híbrida",
      ]),
    ],
    undefined,
    trabaja,
  ),
  pantalla(
    "busqueda",
    3,
    "Tu búsqueda de empleo",
    [
      campo("C10", "¿Cuánto tiempo llevas buscando empleo?", "select", {
        opciones: tiempos,
      }),
      multiple(
        "C11",
        "¿Cuáles son las principales dificultades para encontrar empleo?",
        [
          "Falta de experiencia laboral",
          "Pocas vacantes en mi área o región",
          "Los salarios ofrecidos son muy bajos",
          "Me piden habilidades que no tengo",
          "No tengo título / no he concluido el trámite",
          "Prefieren egresados de universidades presenciales",
          "Responsabilidades familiares o de salud",
          "Otra",
        ],
        { limite: 2 },
      ),
      otro("C11", 7),
    ],
    undefined,
    buscabaEmpleo,
  ),
  pantalla(
    "sin_busqueda",
    3,
    "Tu situación actual",
    [
      radio(
        "C12",
        "¿Cuál es la razón principal por la que no buscas empleo actualmente?",
        [
          "Estoy estudiando",
          "Cuidado de familiares",
          "Motivos de salud",
          "Estoy por iniciar un negocio",
          "Jubilación",
          "Otra",
          "Prefiero no responder",
        ],
      ),
      otro("C12", 5),
    ],
    undefined,
    noBusca,
  ),

  pantalla(
    "vinculacion",
    4,
    "Cómo aplicas lo aprendido",
    [
      radio(
        "D1",
        "¿Qué tanto se relaciona tu trabajo actual con el programa que estudiaste en UNE en Línea?",
        [
          "Totalmente relacionado",
          "Bastante relacionado",
          "Poco relacionado",
          "Nada relacionado",
        ],
      ),
      campo(
        "D2",
        "¿Con qué frecuencia aplicas conocimientos o habilidades que adquiriste en UNE en Línea?",
        "select",
        {
          opciones: [
            "Diariamente",
            "Varias veces por semana",
            "Ocasionalmente",
            "Casi nunca",
            "Nunca",
          ],
        },
      ),
      radio(
        "D3",
        "¿La formación universitaria que adquiriste en UNE en Línea influyó en la obtención de tu empleo o puesto actual?",
        [
          "Sí, era requisito contar con un título universitario (de cualquier carrera)",
          "Sí, era requisito contar con un título de mi carrera o área específica",
          "Sí, era requisito haber estudiado específicamente en UNE en Línea",
          "No era requisito, pero influyó favorablemente",
          "No influyó",
          "No sé",
        ],
      ),
    ],
    undefined,
    trabaja,
  ),
  pantalla(
    "cambios",
    4,
    "Modalidad en línea y cambios laborales",
    [
      campo(
        "D4",
        "¿Tu empleador sabe que tu programa fue en modalidad en línea?",
        "select",
        { opciones: [...siNo, "No sé"] },
      ),
      campo(
        "D5",
        "¿Cómo percibes que tu empleador valora la modalidad en línea de tus estudios?",
        "select",
        {
          opciones: [
            "Como una ventaja",
            "Le es indiferente",
            "Como una desventaja",
            "No sé",
          ],
        },
      ),
      multiple(
        "D6",
        "Desde que concluiste tus estudios, ¿has tenido alguno de estos cambios en tu trabajo?",
        [
          "Ascenso o mayor responsabilidad",
          "Aumento de sueldo",
          "Cambio a un mejor empleo",
          "Cambio de área o sector",
          "Inicié un negocio propio",
          "Ninguno",
        ],
        { exclusiva: 5 },
      ),
      campo(
        "D7",
        "¿En qué medida atribuyes esos cambios a haber estudiado en UNE en Línea?",
        "select",
        {
          opciones: [
            "Totalmente",
            "En gran parte",
            "Parcialmente",
            "Muy poco",
            "Nada",
          ],
          cuando: marca("D6", 0, 1, 2, 3, 4),
        },
      ),
    ],
    undefined,
    trabaja,
  ),
  pantalla(
    "ingresos",
    4,
    "Ingresos y prestaciones",
    [
      campo(
        "E1",
        "¿Cuál es tu ingreso mensual neto aproximado en tu empleo principal?",
        "select",
        { opciones: ingresos },
      ),
      multiple(
        "E2",
        "¿Qué prestaciones recibes?",
        [
          "Aguinaldo",
          "Vacaciones pagadas",
          "Prima vacacional",
          "Seguro de gastos médicos",
          "Fondo de ahorro",
          "Vales de despensa",
          "Reparto de utilidades",
          "Capacitación pagada",
          "Ninguna",
        ],
        { exclusiva: 8 },
      ),
      campo(
        "E3",
        "¿Qué tan satisfecho(a) estás con tu empleo actual en general?",
        "select",
        {
          opciones: [
            "Muy satisfecho(a)",
            "Satisfecho(a)",
            "Ni satisfecho(a) ni insatisfecho(a)",
            "Insatisfecho(a)",
            "Muy insatisfecho(a)",
          ],
        },
      ),
    ],
    undefined,
    trabaja,
  ),
  pantalla(
    "egreso",
    4,
    "Tu experiencia al egresar",
    [
      radio("F1", "Al concluir tus estudios, ¿cuál fue tu situación?", [
        "Ya trabajaba y continué en el mismo empleo",
        "Ya trabajaba y cambié de empleo después de egresar",
        "No trabajaba y conseguí empleo después de egresar",
        "No trabajaba y aún no consigo empleo",
      ]),
      campo(
        "F2",
        "¿Cuánto tiempo tardaste en conseguir tu primer empleo o un nuevo empleo después de egresar?",
        "select",
        {
          opciones: ["Ya lo tenía antes de concluir", ...tiempos],
          cuando: marca("F1", 1, 2),
        },
      ),
      campo("F3", "¿Cómo conseguiste ese empleo?", "select", {
        opciones: [
          "Bolsa de trabajo de UNE",
          "Contactos personales o familiares",
          "Contactos de compañeros o docentes de UNE",
          "Portales de empleo (OCC, LinkedIn, Indeed, etc.)",
          "Redes sociales",
          "Prácticas o servicio social",
          "Convocatoria pública / concurso",
          "Lo creé yo mismo(a) (negocio propio)",
          "Otro",
        ],
        cuando: marca("F1", 1, 2),
      }),
      otro("F3", 8),
      campo(
        "F4",
        "¿Ese empleo estaba relacionado con lo que estudiaste?",
        "select",
        {
          opciones: ["Totalmente", "Bastante", "Poco", "Nada"],
          cuando: marca("F1", 1, 2),
        },
      ),
      campo(
        "F5",
        "¿Cuántos empleos distintos has tenido desde que egresaste?",
        "select",
        {
          opciones: ["Ninguno (sigo en el mismo)", "1", "2", "3 o más"],
          cuando: marca("F1", 0, 1, 2),
        },
      ),
    ],
    undefined,
    trabaja,
  ),
  pantalla(
    "emprendimiento",
    4,
    "Emprendimiento y preparación",
    [
      radio(
        "F6",
        "¿Has emprendido o intentado emprender un negocio desde que egresaste?",
        [
          "Sí, y sigue operando",
          "Sí, pero ya no opera",
          "Lo he intentado pero no lo he concretado",
          "No",
        ],
      ),
      radio(
        "F7",
        "¿Qué tan preparado(a) te sentiste para incorporarte al mercado laboral al egresar?",
        [
          "Muy preparado(a)",
          "Preparado(a)",
          "Poco preparado(a)",
          "Nada preparado(a)",
        ],
      ),
    ],
    undefined,
    marca("C1", 0, 1, 2, 3),
  ),

  ...[0, 4, 8].map((inicio) =>
    pantalla(
      `competencias_${inicio}`,
      5,
      "Evalúa tu formación",
      competencias
        .slice(inicio, inicio + 4)
        .map((nombre, i) =>
          campo(`G1_${inicio + i + 1}`, nombre, "escala", {
            opciones: valoracion,
          }),
        ),
      `¿En qué medida tu programa te preparó en estas competencias? ${inicio / 4 + 1} de 3 · 1 = Nada; 5 = Muy bien.`,
    ),
  ),
  pantalla("competencias_uso", 5, "Competencias que usas y que reforzarías", [
    multiple(
      "G2",
      "¿Cuáles son las competencias que más utilizas en tu trabajo o que más te han pedido en entrevistas?",
      competencias,
      { limite: 3 },
    ),
    multiple(
      "G3",
      "¿Qué competencias te faltaron o deberían reforzarse en el programa?",
      [...competencias, "Ninguna"],
      { limite: 3, exclusiva: competencias.length },
    ),
  ]),
  pantalla("plan", 5, "Capacitación y plan de estudios", [
    radio(
      "G4",
      "Después de egresar, ¿has realizado cursos, certificaciones o capacitaciones relacionadas con tu desarrollo profesional?",
      siNo,
    ),
    campo("G5", "¿En qué temas?", "texto", { cuando: marca("G4", 0) }),
    campo(
      "G6",
      "Si pudieras cambiar una cosa del plan de estudios de tu programa, ¿qué sería?",
      "abierta",
      {
        opcional: true,
        ayuda:
          "Por ejemplo: agregar una materia, incorporar más práctica o actualizar contenidos.",
      },
    ),
    campo(
      "G7",
      "¿Qué tan actualizados están los contenidos de tu programa respecto a lo que exige el mercado laboral?",
      "select",
      {
        opciones: [
          "Muy actualizados",
          "Actualizados",
          "Algo desactualizados",
          "Muy desactualizados",
          "No puedo opinar",
        ],
      },
    ),
  ]),

  ...[0, 3].map((inicio) =>
    pantalla(
      `servicios_${inicio}`,
      6,
      "Servicios para egresados",
      servicios
        .slice(inicio, inicio + 3)
        .map((nombre, i) =>
          campo(`H1_${inicio + i + 1}`, nombre, "escala", {
            opciones: utilidad,
          }),
        ),
      `Indica si utilizaste cada servicio y qué tan útil te resultó. ${inicio / 3 + 1} de 2.`,
    ),
  ),
  pantalla("estudios", 6, "Tus próximos estudios", [
    radio(
      "H2",
      "¿Tienes interés en seguir estudiando en los próximos 2 años?",
      [...siNo, "No lo he decidido"],
    ),
    multiple(
      "H3",
      "¿Qué tipo de estudios te interesan?",
      [
        "Especialidad",
        "Maestría",
        "Doctorado",
        "Diplomado",
        "Certificación profesional",
        "Cursos cortos",
        "Otra licenciatura",
      ],
      { cuando: marca("H2", 0) },
    ),
    campo("H4", "¿En qué área o tema específico?", "texto", {
      cuando: marca("H2", 0),
    }),
    campo("H5", "¿Considerarías a UNE en Línea para esos estudios?", "select", {
      opciones: [
        "Definitivamente sí",
        "Probablemente sí",
        "Probablemente no",
        "Definitivamente no",
      ],
    }),
    radio(
      "H6",
      "¿Por qué no considerarías a UNE en Línea?",
      [
        "No ofrece el programa que busco",
        "Precio",
        "Prefiero modalidad presencial",
        "Busco otra institución con más prestigio",
        "Mala experiencia previa",
        "Otra",
      ],
      { opcional: true, cuando: marca("H5", 2, 3) },
    ),
    otro("H6", 5),
  ]),

  pantalla("recomendacion", 7, "Tu opinión sobre UNE en Línea", [
    campo(
      "I1",
      "¿Qué tan probable es que recomiendes UNE en Línea a un familiar, amigo(a) o colega?",
      "escala",
      {
        opciones: Array.from({ length: 11 }, (_, i) => String(i)),
        ayuda: "0 = Nada probable · 10 = Muy probable",
      },
    ),
    campo("I2", "¿Cuál es la razón principal de tu calificación?", "abierta"),
    campo(
      "I3",
      "¿El programa cumplió las expectativas que tenías al inscribirte?",
      "select",
      {
        opciones: [
          "Las superó",
          "Las cumplió",
          "Las cumplió parcialmente",
          "No las cumplió",
        ],
      },
    ),
    radio(
      "I4",
      "Si pudieras decidir de nuevo, ¿volverías a estudiar el mismo programa en UNE en Línea?",
      [
        "Sí, el mismo programa en UNE",
        "Otro programa, pero en UNE",
        "El mismo programa, pero en otra institución",
        "Algo completamente distinto",
      ],
    ),
  ]),
  pantalla("testimonio", 7, "Comparte tu experiencia", [
    campo(
      "I5",
      "¿Te gustaría compartir un testimonio sobre tu experiencia?",
      "abierta",
      { opcional: true },
    ),
    radio(
      "I6",
      "¿Autorizas a UNE en Línea a utilizar tu testimonio en materiales institucionales?",
      [
        "Sí, con mi nombre y programa",
        "Sí, de forma anónima (solo programa)",
        "No",
      ],
      { cuando: tiene("I5") },
    ),
    radio(
      "I7",
      "¿Estarías dispuesto(a) a participar en una entrevista breve (15 min) sobre tu experiencia?",
      siNo,
    ),
    campo("I7_contacto", "Correo electrónico o teléfono", "texto", {
      cuando: marca("I7", 0),
    }),
  ]),
];
