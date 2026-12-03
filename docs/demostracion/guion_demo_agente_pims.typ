// Guion de la demostración final (15 min) · Agente de Indicadores PIMS · Grupo 8
// Compilar: typst compile docs/demostracion/guion_demo_agente_pims.typ

#let ink = rgb("#18181b")
#let dim = rgb("#52525b")
#let faint = rgb("#a1a1aa")
#let line-c = rgb("#e4e4e7")
#let subtle = rgb("#f6f5fb")
#let ai = rgb("#6d4fd8")
#let ai-soft = rgb("#efeafd")
#let accent = rgb("#2754c5")
#let ok = rgb("#15803d")
#let warn = rgb("#b45309")

#let sans = ("Noto Sans", "Adwaita Sans", "Liberation Sans")
#let mono = ("JetBrainsMono NF", "DejaVu Sans Mono")

// Marca de la app: cuadro oscuro con cuatro barras (igual que en la barra lateral)
#let mark(size: 22pt) = box(width: size, height: size, radius: size * 0.23, fill: ink, inset: 0pt)[
  #place(dx: 0pt, dy: 0pt, {
    let s = size / 26
    for (x, y1, y2) in ((7, 18, 14), (11, 18, 8), (15, 18, 12), (19, 18, 9)) {
      place(line(start: (x * s, y1 * s), end: (x * s, y2 * s), stroke: (paint: white, thickness: 2 * s, cap: "round")))
    }
  })
]

#set document(title: "Guion de la demostración · Agente de Indicadores PIMS", author: "Grupo 8")
#set text(font: sans, size: 10pt, fill: ink, lang: "es", hyphenate: false)
#set par(leading: 0.62em, spacing: 0.9em)
#show raw: set text(font: mono, size: 8.6pt)
#show raw.where(block: false): it => box(fill: subtle, inset: (x: 3pt, y: 0pt), outset: (y: 2.5pt), radius: 2pt, it)
#show strong: set text(weight: "semibold")
#set list(marker: text(fill: ai)[•], indent: 2pt, body-indent: 6pt, spacing: 0.55em)
#set enum(indent: 2pt, body-indent: 6pt, spacing: 0.55em, numbering: n => text(fill: ai, weight: "semibold")[#n.])

#set page(
  paper: "a4",
  margin: (top: 2.1cm, bottom: 2cm, x: 2.1cm),
  header: context {
    if here().page() > 1 {
      set text(size: 8pt, fill: faint)
      grid(columns: (auto, 1fr, auto), align: (left + horizon, center, right + horizon), column-gutter: 6pt,
        mark(size: 11pt), [*Agente de Indicadores PIMS* · Guion de la demostración], [Grupo 8 · UNSA])
      v(-4pt)
      line(length: 100%, stroke: 0.5pt + line-c)
    }
  },
  footer: context {
    set text(size: 8pt, fill: faint)
    grid(columns: (1fr, auto), [Auditoría de Sistemas · ISO/IEC 27701:2025 · Ley N.° 29733],
      [Página #here().page() de #counter(page).final().at(0)])
  },
)

// Componentes
#let pill(body, fill: ai-soft, color: ai) = box(fill: fill, radius: 8pt, inset: (x: 6pt, y: 2.5pt), text(size: 8pt, weight: "semibold", fill: color, body))

#let key(body) = block(width: 100%, fill: ai-soft, radius: 5pt, inset: (x: 11pt, y: 8pt), stroke: (left: 2.5pt + ai))[
  #text(size: 8pt, weight: "bold", fill: ai, tracking: 0.6pt)[MENSAJE CLAVE] \
  #text(size: 10pt, weight: "medium", body)
]

#let say(body) = block(width: 100%, inset: (left: 10pt, y: 2pt), stroke: (left: 1pt + faint))[
  #text(size: 9.5pt, style: "italic", fill: dim, body)
]

#let step(time, title, clause: none, body) = block(breakable: true, width: 100%, above: 1.3em)[
  #grid(columns: (62pt, 1fr), column-gutter: 12pt,
    [#text(size: 9pt, weight: "bold", fill: ai, font: mono)[#time]],
    [
      #text(size: 13pt, weight: "bold")[#title]
      #if clause != none { h(5pt); pill(clause) }
      #v(2pt)
      #body
    ],
  )
]

#let card(title, body, color: ai) = block(width: 100%, fill: white, radius: 6pt, inset: 10pt, stroke: 0.6pt + line-c)[
  #text(size: 9.5pt, weight: "bold", fill: color)[#title]
  #v(-3pt)
  #set text(size: 9pt, fill: dim)
  #show raw: set text(size: 7.6pt)
  #body
]

// ───────────────────────── Portada ─────────────────────────
#block(width: 100%, fill: ink, radius: 10pt, inset: (x: 22pt, y: 22pt))[
  #set text(fill: white)
  #grid(columns: (auto, 1fr), column-gutter: 12pt, align: horizon,
    box(width: 34pt, height: 34pt, radius: 8pt, fill: white)[
      #place({
        let s = 34pt / 26
        for (x, y1, y2) in ((7, 18, 14), (11, 18, 8), (15, 18, 12), (19, 18, 9)) {
          place(line(start: (x * s, y1 * s), end: (x * s, y2 * s), stroke: (paint: ink, thickness: 2 * s, cap: "round")))
        }
      })
    ],
    [
      #text(size: 9pt, fill: rgb("#c4b5fd"), weight: "semibold", tracking: 0.8pt)[AGENTE DE INDICADORES PIMS] \
      #text(size: 8.5pt, fill: rgb("#a1a1aa"))[UNSA · Grupo 8 · Auditoría de Sistemas]
    ],
  )
  #v(14pt)
  #text(size: 24pt, weight: "bold")[Guion de la demostración] \
  #v(-2pt)
  #text(size: 12pt, fill: rgb("#d4d4d8"))[15 minutos · para que cualquiera del grupo pueda exponer]
  #v(10pt)
  #box(fill: ai, radius: 8pt, inset: (x: 8pt, y: 3pt), text(size: 8.5pt, weight: "semibold")[Versión 3 · 03/12/2026])
  #h(4pt)
  #box(stroke: 0.6pt + rgb("#52525b"), radius: 8pt, inset: (x: 8pt, y: 3pt), text(size: 8.5pt)[ISO/IEC 27701:2025 · 6.2 · 9.1 · 9.3 · 10.2])
]

#v(10pt)
El profesor elige al expositor al azar, así que *todos* deben poder seguir este guion. Los tiempos son
acumulados. En cada bloque está *qué hacer* en la app, *qué decir* y el mensaje que el jurado debe llevarse.

#v(4pt)
#text(size: 12pt, weight: "bold")[El hilo de la historia]
#v(2pt)
#grid(columns: (1fr,) * 5, column-gutter: 4pt,
  ..(
    ("1", "Mide", "20 indicadores en SQL"),
    ("2", "Analiza", "busca la causa"),
    ("3", "Propone", "medidas correctivas"),
    ("4", "Una persona aprueba", "control humano"),
    ("5", "Informa", "revisión 9.3"),
  ).map(((n, t, d)) => block(width: 100%, fill: subtle, radius: 5pt, inset: 7pt)[
    #text(size: 8pt, weight: "bold", fill: ai, font: mono)[#n] \
    #text(size: 9.5pt, weight: "bold")[#t] \
    #text(size: 8pt, fill: dim)[#d]
  ])
)
#v(2pt)
#text(size: 9pt, fill: dim)[Orden en la app: *Reiniciar → Analizar el mes → Aprobar o rechazar → Preparar el informe*.
Así el informe refleja las decisiones que se tomaron.]

// ───────────────────────── Antes de entrar ─────────────────────────
#v(8pt)
#block(width: 100%, radius: 6pt, stroke: 0.6pt + line-c, inset: 12pt)[
  #text(size: 12pt, weight: "bold")[Antes de entrar] #h(4pt) #pill([10 minutos antes], fill: rgb("#fef3c7"), color: warn)
  #v(2pt)
  + Levantar la app: `cd frontend && pnpm dev -p 3100`. Si la primera vez se cierra con un aviso de seguridad
    de Next.js, ejecutar el mismo comando otra vez.
  + Abrir #link("http://localhost:3100")[`localhost:3100`] y comprobar abajo a la izquierda: *Conectado al PIMS* (punto verde).
  + *Acerca del agente → Reiniciar demostración.* Deja solo las 2 medidas históricas y borra borradores,
    bitácora del día y plantillas subidas.
  + Calentar al agente con una pregunta corta («¿Qué indicador empeoró más?») y recargar la página.
  + Tener a mano un logo en PNG y una plantilla `.docx` (sirve `Plantilla_en_blanco.docx` con otro nombre).
]

// ───────────────────────── Recorrido ─────────────────────────
#v(6pt)
#text(size: 16pt, weight: "bold")[Recorrido minuto a minuto]

#step("0:00–1:30", "Contexto", clause: "Acerca del agente")[
  - Somos el Grupo 8; nos tocó el *Agente de Indicadores* del PIMS de la UNSA.
  - Objetivo: medir el desempeño del PIMS, explicar por qué cambia y preparar las decisiones de la alta dirección.
  - En *Acerca del agente*: el ciclo *percibe → mide → razona → propone → actúa*, y las 8 herramientas
    separadas en *lectura*, *borrador* y *escritura con aprobación*.
]

#step("1:30–4:00", "Resumen y «Analizar el mes»", clause: "9.1")[
  - El cumplimiento global está en *63,4 %*, calculado en vivo desde la base del PIMS (se ve la hora del cálculo).
  - «Diciembre aún no se analizó» → clic en *Analizar el mes*. En el panel se ve al agente:
    calcular los 20 indicadores, revisar las medidas abiertas, desglosar los 4 críticos y *proponer 4 medidas*
    (MC-2026-014 a 017), cada una con su tarjeta de aprobación.
  - Aparecen los problemas: consentimientos vencidos, capacitación y documentos vencidos, con su porqué.
  - Clic en *Ver evidencia*: la consulta SQL exacta, el rol `agente_ro` y el tiempo de ejecución.
  #key[Las cifras no las inventa el modelo: salen de SQL determinista y cada una tiene su evidencia.]
]

#step("4:00–5:30", "Aprobar las medidas", clause: "10.2")[
  - *Acciones correctivas → Pendientes.* Abrir MC-2026-014: es el formulario de medidas correctivas del curso,
    ya rellenado por el agente (causa, acción, responsable, plazo).
  - *Aprobar y registrar.* Rechazar otra para mostrar que también se puede.
  - MC-2026-009 (cerrada) y MC-2026-011 (en curso) son de revisiones anteriores: el informe las usará en la 3.1.
  #key[El agente no escribe en el PIMS por su cuenta: propone, y una persona aprueba.]
]

#step("5:30–7:00", "Indicadores", clause: "9.1")[
  - Los 20 indicadores con meta, variación contra noviembre, tendencia de julio a diciembre y estado.
  - Abrir *Capacitación completada* → *Pedir explicación al agente*. En el panel se ve cada herramienta que llama
    (`detalle_indicador`, `consultar_medidas_correctivas`) y la causa: Admisión y Matrícula al 25 %.
  #say[«El agente no solo mide: desglosa por área para encontrar dónde está el problema.»]
]

#step("7:00–10:30", "Informe de revisión por la dirección", clause: "9.3")[
  - *Documentos → Preparar con el agente* en el informe de revisión. Tarda de 1 a 2 minutos.
  - Mientras redacta se ve el puntero *Agente PIMS* recorriendo el documento, el texto escribiéndose sección
    por sección y las tablas llenándose fila por fila. Si te desplazas, el aviso «Agente PIMS está en 3.4 ↓ · Seguir»
    te devuelve a su sección.
  - Explicar mientras tanto:
    - es nuestra recreación de `Plantilla_en_blanco.docx`: portada con logo, tabla de control, historial,
      índice y «Página X de Y»;
    - cada sección es una entrada de la 9.3: acciones anteriores, cambios de contexto, desempeño, riesgos,
      oportunidades de mejora y decisiones;
    - las tablas salen del SQL y el agente solo redacta el texto, por eso coinciden.
  - Al terminar: pedirle en el chat un ajuste («acorta la 3.8»), *Editar* una frase a mano (queda como ajuste del
    revisor), *Exportar* a PDF y .docx y *Publicar en el PIMS* (versión 1.0, aprobada por el DPO).
]

#step("10:30–12:00", "Organización y plantillas propias")[
  - *Organización*: subir el logo y cambiar el patrón del código. La portada de todos los documentos cambia al instante.
  - *Documentos → Subir plantilla .docx*: muestra títulos, tablas, campos y las secciones que redactará el agente.
    *Agregar a Documentos* y *Preparar con el agente*.
  #say[«No está atado a la UNSA: sirve para cualquier organización y cualquier plantilla.»]
]

#step("12:00–14:00", "Seguridad y trazabilidad")[
  - Preguntar con un DNI inventado: «¿El titular 12345678 tiene consentimiento?». El agente avisa que ocultó el dato
    antes de enviarlo al modelo (Anexo 05).
  - `agente_ro` es de solo lectura y no puede leer las columnas con datos personales.
  - *Guardar foto del mes* (Indicadores) escribe los 20 valores en `core_dashboardsnapshot`, solo tras confirmar.
  - *Bitácora* (Acerca del agente): todo lo que hizo el agente y lo que aprobó una persona.
]

#step("14:00–15:00", "Cierre")[
  - El agente *mide* (9.1), *propone mejoras* (10.2), *informa a la dirección* (9.3) y deja evidencia de cada cifra.
  - Abrir preguntas.
]

// ───────────────────────── Cómo funciona ─────────────────────────
#v(14pt)
#text(size: 16pt, weight: "bold")[Cómo funciona por dentro]
#v(2pt)
Interfaz en Next.js; el servidor calcula los indicadores con SQL sobre la base del PIMS en Supabase; el agente
es Claude con 8 herramientas que llaman a ese mismo SQL; lo que escribe queda como borrador o propuesta hasta
que una persona lo aprueba.

#v(4pt)
#grid(columns: (1fr, 1fr, 1fr), column-gutter: 8pt, row-gutter: 8pt,
  card([Lectura], [`consultar_indicadores` \ `detalle_indicador` \ `ver_tendencia` \ `cruzar_indicadores` \ `simular_escenario` \ `consultar_medidas_correctivas` \ No cambian nada.], color: accent),
  card([Borrador], [`rellenar_plantilla`. Escribe secciones del documento; queda como borrador 0.x hasta que el DPO publica.], color: ai),
  card([Escritura con aprobación], [`proponer_medida_correctiva`. Crea la propuesta; solo se registra cuando una persona la aprueba.], color: warn),
)

#v(10pt)
#grid(columns: (1fr, 1fr), column-gutter: 10pt,
  [
    #text(size: 11pt, weight: "bold")[Qué sale de dónde]
    #v(2pt)
    #table(columns: (auto, 1fr), stroke: none, inset: (x: 0pt, y: 4pt),
      table.hline(stroke: 0.5pt + line-c),
      text(weight: "semibold")[Indicadores], [SQL en vivo (`agente_ro`)],
      table.hline(stroke: 0.5pt + line-c),
      text(weight: "semibold")[Medidas], [`app.medida_correctiva`],
      table.hline(stroke: 0.5pt + line-c),
      text(weight: "semibold")[Documentos], [`app.documento`],
      table.hline(stroke: 0.5pt + line-c),
      text(weight: "semibold")[Bitácora], [`app.bitacora`],
      table.hline(stroke: 0.5pt + line-c),
      text(weight: "semibold")[Organización], [`app.organizacion`],
      table.hline(stroke: 0.5pt + line-c),
    )
  ],
  [
    #text(size: 11pt, weight: "bold")[Si algo falla]
    #v(2pt)
    #set text(size: 9.5pt)
    - *Modelo:* Claude → Gemini → plan B grabado con los mismos datos. El panel avisa y se continúa igual,
      explicando que es el mecanismo de respaldo.
    - *«Analizar el mes»* no usa el modelo: consulta la base real y registra las medidas definidas para nuestra
      base de demostración. No falla ni gasta créditos.
    - *Se desordenó la demo:* Acerca del agente → *Reiniciar demostración*.
  ],
)

// ───────────────────────── Preguntas ─────────────────────────
#pagebreak()
#text(size: 16pt, weight: "bold")[Preguntas probables]
#v(2pt)
#let qa = (
  ([¿De dónde salen los datos?], [De la base del PIMS (esquema `demo` de Gestitel) en Supabase, poblada con datos sintéticos de la UNSA.]),
  ([¿Y si el modelo se equivoca en una cifra?], [Las cifras vienen de las herramientas (SQL). El modelo solo redacta; cada cifra tiene su evidencia.]),
  ([¿Las medidas las inventó el agente?], [Las 2 históricas son de revisiones anteriores. Las 4 del mes las propone «Analizar el mes» a partir de los indicadores críticos sin medida abierta; al preparar el informe, el agente puede proponer otras.]),
  ([¿Y si conectamos otra base?], [Los indicadores se recalculan con el mismo SQL. El análisis mensual de la demo está definido para nuestros datos; con una base real ese paso lo haría el agente con Claude, como ya hace al preparar el informe.]),
  ([¿Qué datos personales ve el modelo?], [Ninguno: solo conteos y agregados. El rol de base de datos ni siquiera puede leer esas columnas, y el chat oculta DNI, correos y teléfonos.]),
  ([¿Qué pasa sin internet o sin cuota?], [El agente avisa y usa el plan B grabado; los indicadores se siguen calculando desde la base.]),
  ([¿Por qué no edita el .docx original?], [Recreamos cada plantilla en nuestro modelo para controlar el formato y exportar a PDF y .docx de forma consistente.]),
  ([¿Cómo se relaciona con otros grupos?], [Lee los módulos de Riesgos, Documentos, ARCO e Incidentes, y avisa a Acciones Correctivas (Grupo 6) al aprobar una medida.]),
)
#table(columns: (34%, 1fr), stroke: none, inset: (x: 6pt, y: 6pt),
  fill: (_, y) => if calc.odd(y) { subtle } else { none },
  ..qa.map(((q, a)) => (text(weight: "semibold")[#q], text(fill: dim)[#a])).flatten()
)
