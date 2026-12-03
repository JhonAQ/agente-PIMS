// Guion de la demostración final (15 min) · Agente de Indicadores PIMS · Grupo 8
// Compilar desde esta carpeta: typst compile guion_demo_agente_pims.typ

#set document(title: "Agente PIMS: guion de la demostración final", author: "Grupo 8")

#let ink = rgb("#1B1825")
#let body-c = rgb("#4A4560")
#let morado = rgb("#6D4FD8")
#let lila = rgb("#C4B5FD")
#let tint = rgb("#EFEAFD")
#let card-c = rgb("#FDFCFF")
#let line-c = rgb("#D6CCF9")
#let dark1 = rgb("#100C1F")
#let dark2 = rgb("#43308A")
#let ambar = rgb("#B45309")

#let display = "Poppins"
#let mono = ("JetBrainsMono NF", "DejaVu Sans Mono")
#set text(font: ("Noto Sans", "Liberation Sans"), size: 9.8pt, lang: "es", fill: body-c, hyphenate: false)
#set par(justify: false, leading: 0.66em)
#show raw: set text(font: mono, size: 8.4pt)
#show raw.where(block: false): it => box(fill: tint, inset: (x: 3pt), outset: (y: 2.5pt), radius: 3pt, text(fill: rgb("#4B32B8"), it))
#show strong: set text(weight: "bold", fill: ink)

// ------------------------------------------------------------ Piezas de la marca
// Puntero del agente: la flecha morada con su etiqueta, igual que en la app
#let flecha(s: 1) = polygon(fill: morado, stroke: (paint: white, thickness: 1.3pt * s, join: "round"),
  (1.5pt * s, 1.5pt * s), (16pt * s, 9.2pt * s), (9.4pt * s, 10.6pt * s), (6.3pt * s, 17.6pt * s))
#let puntero(s: 1) = box[
  #flecha(s: s)
  #place(dx: 13pt * s, dy: 13pt * s, box(fill: morado, radius: (top-left: 2pt, rest: 7pt * s), inset: (x: 6pt * s, y: 2.5pt * s),
    text(size: 8pt * s, weight: "semibold", fill: white)[Agente PIMS]))
]
#let caret = box(width: 1.6pt, height: 8pt, fill: morado, baseline: 1.5pt)

// Marca de la app: cuadro con cuatro barras
#let marca(size: 22pt, fondo: ink, barras: white) = box(width: size, height: size, radius: size * 0.23, fill: fondo)[
  #let s = size / 26
  #for (x, y) in ((7, 14), (11, 8), (15, 12), (19, 9)) {
    place(line(start: (x * s, 18 * s), end: (x * s, y * s), stroke: (paint: barras, thickness: 2.2 * s, cap: "round")))
  }
]

#let barra(w, c: rgb("#E4E1EE")) = box(width: w, height: 4.2pt, radius: 2pt, fill: c)

// Hoja de documento con el agente trabajando: el texto escribiéndose y la tabla llenándose
#let hoja = block(width: 9cm, fill: white, radius: 6pt, inset: 14pt)[
  #set align(left)
  #set text(fill: ink, size: 7pt)
  #grid(columns: (auto, 1fr), column-gutter: 6pt, align: horizon,
    box(width: 14pt, height: 14pt, radius: 7pt, fill: rgb("#7A1E2A")),
    [#text(size: 6pt, fill: rgb("#8A86A0"))[Universidad Nacional de San Agustín de Arequipa] \ #text(weight: "bold", size: 7.5pt)[INFORME DE REVISIÓN POR LA DIRECCIÓN]],
  )
  #v(6pt)
  #text(weight: "bold", size: 7.5pt)[3.3 Desempeño del PIMS]
  #v(1pt)
  #barra(100%) #v(-4pt) #barra(92%) #v(-4pt) #barra(64%)
  #v(3pt)
  #block(width: 100%, fill: tint, radius: 3pt, inset: (x: 5pt, y: 4pt))[
    #set text(size: 6.8pt)
    El cumplimiento global bajó a *63,4 %*: tres indicadores críticos explican la caída, empezando por los consen#caret
  ]
  #v(4pt)
  #table(columns: (1fr, auto, auto), inset: (x: 4pt, y: 3pt), stroke: 0.4pt + rgb("#9C98B0"),
    text(weight: "bold")[Indicador], text(weight: "bold")[Valor], text(weight: "bold")[Meta],
    [Consentimientos vigentes], [71,8 %], [85 %],
    [Capacitación completada], [58,0 %], [90 %],
    table.cell(fill: tint)[Documentos vigentes], table.cell(fill: tint)[#h(18pt)], table.cell(fill: tint)[#h(12pt)],
  )
]

#let pill(body, fill: tint, color: rgb("#4B32B8")) = box(fill: fill, inset: (x: 8pt, y: 3.5pt), radius: 10pt,
  text(8.3pt, weight: "semibold", fill: color, body))

// ------------------------------------------------------------ PORTADA
#page(paper: "a4", margin: (x: 1.8cm, y: 1.8cm),
  fill: gradient.linear(dark1, rgb("#211846"), dark2, angle: 60deg),
  background: {
    for i in range(0, 24) {
      for j in range(0, 34) {
        place(dx: i * 0.9cm, dy: j * 0.9cm, circle(radius: 0.7pt, fill: rgb("#6B58B8").transparentize(70%)))
      }
    }
  })[
  #set text(fill: rgb("#E6E0FA"))
  #grid(columns: (auto, 1fr, auto), column-gutter: 8pt, align: horizon,
    marca(size: 18pt, fondo: white, barras: ink),
    text(9.5pt, weight: "semibold", tracking: 1.6pt, fill: rgb("#F3EFFF"))[AGENTE DE INDICADORES PIMS],
    text(8.5pt, tracking: 1.4pt, fill: lila)[GRUPO 8],
  )

  // Hoja con el agente trabajando
  #place(top + right, dx: -1.3cm, dy: 1.7cm, rotate(-3deg)[
    #hoja
    #place(top + left, dx: 8.35cm, dy: 2.55cm, puntero(s: 1.15))
  ])

  #v(8.4cm)
  #text(font: display, size: 60pt, weight: "extrabold", fill: rgb("#F6F3FF"), tracking: -2.5pt)[Agente PIMS#text(fill: rgb("#A78BFA"))[.]]
  #v(-0.5cm)
  #text(font: display, size: 25pt, weight: "bold", fill: rgb("#F6F3FF"))[Guion de la] \
  #text(font: display, size: 25pt, weight: "bold", fill: lila)[demostración final]
  #v(0.25cm)
  #box(width: 2.2cm, height: 3pt, radius: 2pt, fill: morado)
  #v(0.15cm)
  #block(width: 12.5cm)[#text(10.8pt)[Qué hacer en la app, qué decir y el mensaje que el jurado debe llevarse, bloque por bloque. El profesor elige al expositor al azar: cualquiera del grupo debe poder seguirlo.]]

  #v(1fr)
  #let dato(n, t) = block(width: 100%, fill: rgb("#FFFFFF").transparentize(92%), stroke: 0.6pt + rgb("#5B4A9A"), radius: 14pt, inset: (x: 10pt, y: 11pt))[
    #align(center)[
      #text(font: display, size: 21pt, weight: "extrabold", fill: rgb("#F6F3FF"))[#n] \
      #v(-6pt)
      #text(8pt, tracking: 1pt, fill: lila)[#upper(t)]
    ]
  ]
  #grid(columns: (1fr,) * 4, gutter: 8pt,
    dato("15", "minutos"), dato("20", "indicadores SQL"), dato("8", "herramientas"), dato("4", "cláusulas ISO"))
  #v(0.5cm)
  #block(width: 100%, fill: rgb("#FFFFFF").transparentize(94%), radius: 12pt, inset: 12pt)[
    #show strong: set text(fill: rgb("#F6F3FF"))
    #text(9pt)[*Cómo usarlo.* Cada bloque dice qué hacer en la app y qué decir; no es un texto para leer: dilo con tus palabras y apóyate en el mensaje clave. El orden importa: *reiniciar → analizar el mes → aprobar → preparar el informe*, así el informe refleja las decisiones.]
  ]
  #v(0.45cm)
  #line(length: 100%, stroke: 0.6pt + rgb("#5B4A9A"))
  #v(-4pt)
  #text(8pt, tracking: 2pt)[EPIS · UNSA · AUDITORÍA DE SISTEMAS · ISO/IEC 27701:2025 · LEY N.° 29733]
]

// ------------------------------------------------------------ PÁGINAS INTERIORES
#set page(paper: "a4", margin: (x: 1.8cm, top: 1.9cm, bottom: 2cm),
  fill: gradient.linear(rgb("#F7F5FC"), rgb("#ECE6FA"), angle: 45deg),
  header: context [
    #set text(8pt, tracking: 1.5pt)
    #box(baseline: 25%, marca(size: 11pt)) #h(3pt) #text(weight: "semibold", fill: ink)[AGENTE PIMS] #h(1fr) #text(fill: morado)[GUION DE LA DEMOSTRACIÓN]
  ],
  footer: context [
    #set text(8pt, tracking: 2pt, fill: ink)
    #grid(columns: (auto, 1fr, auto), gutter: 8pt, align: horizon,
      [MIDE. EXPLICA. PROPONE.], line(length: 100%, stroke: 0.6pt + line-c),
      text(weight: "bold", fill: morado, tracking: 0pt)[#counter(page).display("01")])
  ])

#set block(spacing: 0.75em)

#let acto(n, titulo, sub, tiempo, clausula) = {
  v(0.5em)
  block(sticky: true, width: 100%, fill: gradient.linear(rgb("#1E1736"), rgb("#3A2A6E"), angle: 20deg),
    radius: 16pt, inset: (x: 14pt, y: 12pt))[
    #grid(columns: (auto, 1fr, auto), gutter: 12pt, align: horizon,
      box(width: 1.3cm, height: 1.3cm, radius: 0.65cm, fill: rgb("#FFFFFF").transparentize(88%), stroke: 1pt + rgb("#8B6CF0"),
        align(center + horizon, text(font: display, size: 17pt, weight: "extrabold", fill: rgb("#F6F3FF"))[#n])),
      [
        #text(font: display, size: 15pt, weight: "bold", fill: rgb("#F6F3FF"))[#titulo] \
        #text(8pt, tracking: 1.5pt, fill: lila)[#upper(sub)]
      ],
      align(right)[
        #text(font: display, size: 19pt, weight: "extrabold", fill: rgb("#F6F3FF"))[#tiempo] \
        #text(8.5pt, fill: rgb("#E6E0FA"))[#clausula]
      ],
    )
  ]
  v(0.2em)
}

#let etiqueta(t, c: morado) = text(7.6pt, weight: "bold", tracking: 1pt, fill: c)[#upper(t)]

#let paso(num, titulo, hacer, decir, clave: none) = block(breakable: false, width: 100%, fill: card-c, radius: 14pt,
  inset: (x: 12pt, y: 10pt), stroke: 0.5pt + rgb("#E4DCFC"))[
  #grid(columns: (auto, 1fr), gutter: 11pt,
    box(width: 0.95cm, height: 0.95cm, radius: 0.475cm, fill: tint,
      align(center + horizon, text(font: display, size: 11pt, weight: "bold", fill: morado)[#num])),
    [
      #text(font: display, size: 12pt, weight: "bold", fill: ink)[#titulo]
      #v(-1pt)
      #grid(columns: (1fr, 1fr), column-gutter: 14pt, row-gutter: 4pt,
        etiqueta("En la app"), etiqueta("Qué decir", c: rgb("#8A86A0")),
        hacer, text(style: "italic")[#decir],
      )
      #if clave != none [
        #v(-1pt)
        #box(fill: tint, radius: 8pt, inset: (x: 8pt, y: 5pt))[#text(8.5pt, fill: rgb("#4B32B8"))[#text(weight: "bold")[MENSAJE CLAVE] · #clave]]
      ]
    ],
  )
]

#let pase(texto) = block(width: 100%, fill: morado, radius: 14pt, inset: (x: 14pt, y: 10pt))[
  #text(9.5pt, fill: card-c)[#text(weight: "bold", tracking: 1pt)[TRANSICIÓN →] #h(4pt) _#texto _]
]

#let tarjeta(titulo, body, color: morado) = block(width: 100%, fill: card-c, radius: 14pt, inset: 12pt, stroke: 0.5pt + rgb("#E4DCFC"))[
  #text(font: display, size: 11.5pt, weight: "bold", fill: color)[#titulo]
  #v(-2pt)
  #body
]

// ------------------------------------------------------------ ANTES DE ENTRAR
#block(width: 100%, fill: card-c, radius: 16pt, inset: 14pt, stroke: 0.5pt + rgb("#E4DCFC"))[
  #grid(columns: (1fr, auto), align: horizon,
    text(font: display, size: 15pt, weight: "bold", fill: ink)[Antes de entrar],
    pill([10 minutos antes], fill: rgb("#FEF3C7"), color: ambar))
  #v(-2pt)
  #let chk(n, body) = grid(columns: (auto, 1fr), column-gutter: 9pt,
    box(width: 15pt, height: 15pt, radius: 4pt, stroke: 1.2pt + morado, align(center + horizon, text(8pt, weight: "bold", fill: morado)[#n])), body)
  #grid(columns: (1fr, 1fr), column-gutter: 16pt, row-gutter: 9pt,
    chk(1)[Levantar la app: `cd frontend && pnpm dev -p 3100`. Si se cierra con el aviso de seguridad de Next.js, ejecutar el mismo comando otra vez.],
    chk(2)[Abrir `localhost:3100` y comprobar abajo a la izquierda: *Conectado al PIMS*, con punto verde.],
    chk(3)[*Acerca del agente → Reiniciar demostración.* Quedan solo las 2 medidas históricas; se borran borradores y plantillas subidas.],
    chk(4)[Calentar al agente con una pregunta corta («¿Qué indicador empeoró más?») y recargar la página.],
    chk(5)[Tener a mano un logo PNG y una plantilla `.docx` (sirve `Plantilla_en_blanco.docx` con otro nombre).],
    chk(6)[Si Claude falla, el panel lo avisa y pasa a Gemini o al plan B grabado. Se sigue igual y se explica el respaldo.],
  )
]

// ------------------------------------------------------------ RECORRIDO
#acto("1", "Medir y analizar", "Acerca del agente · Resumen", "0:00–4:00", "Cláusulas 6.2 y 9.1")

#paso("1", "Contexto",
  [Abrir *Acerca del agente*. Señalar el ciclo *percibe → mide → razona → propone → actúa* y las 8 herramientas: de lectura, de borrador y de escritura con aprobación.],
  [«Somos el Grupo 8 y nos tocó el Agente de Indicadores del PIMS de la UNSA. Mide el desempeño, explica por qué cambia y prepara las decisiones de la alta dirección.»])

#paso("2", "El mes en una pantalla",
  [Ir a *Resumen*. Leer el cumplimiento global, *63,4 %*, y la hora del cálculo. «Lo que necesita una decisión» dice *Diciembre aún no se analizó*.],
  [«Estos números se calculan en vivo con SQL sobre la base del PIMS en Supabase. Todavía nadie los ha interpretado: eso lo hace el agente.»])

#paso("3", "Analizar el mes",
  [Clic en *Analizar el mes*. En el panel: calcula los 20 indicadores, revisa las medidas abiertas, desglosa los 4 críticos y *propone 4 medidas* (MC-2026-014 a 017) con su tarjeta de aprobación. Luego *Ver evidencia* en un problema.],
  [«El agente encontró la causa de cada caída y propuso una medida para cada indicador crítico. Aquí está la consulta exacta, el rol con que se ejecutó y el tiempo.»],
  clave: [las cifras no las inventa el modelo: salen de SQL determinista y cada una tiene su evidencia.])

#pase[«El agente ya propuso. Ahora decide una persona.»]

#acto("2", "Decidir", "Acciones correctivas · Indicadores", "4:00–7:00", "Cláusulas 10.2 y 9.1")

#paso("4", "Aprobar las medidas",
  [*Acciones correctivas → Pendientes.* Abrir MC-2026-014: es el formulario del curso ya rellenado (causa, acción, responsable, plazo). *Aprobar y registrar.* Rechazar otra para mostrar que también se puede.],
  [«MC-2026-009, cerrada, y MC-2026-011, en curso, son de revisiones anteriores; el informe las usará como acciones previas.»],
  clave: [el agente no escribe en el PIMS por su cuenta: propone, y una persona aprueba.])

#paso("5", "Preguntarle al agente",
  [*Indicadores → Capacitación completada → Pedir explicación al agente.* Se ve cada herramienta que llama (`detalle_indicador`, `consultar_medidas_correctivas`) y la respuesta.],
  [«No solo mide: desglosa por área. Admisión y Matrícula están al 25 %, justo donde ocurren los incidentes.»])

#pase[«Con las decisiones tomadas, el agente prepara el informe para la alta dirección.»]

#acto("3", "Informar", "Documentos · Organización", "7:00–12:00", "Cláusula 9.3")

#paso("6", "El agente redacta en vivo",
  [*Documentos → Preparar con el agente* en el informe de revisión (1 a 2 minutos). Se ve el puntero #box(baseline: 20%, flecha(s: 0.55)) *Agente PIMS* recorriendo la hoja, el texto escribiéndose y las tablas llenándose fila por fila. Si te desplazas, «Agente PIMS está en 3.4 ↓ · Seguir» te devuelve.],
  [«Es nuestra recreación de la plantilla del curso: portada, tabla de control, historial e índice. Cada sección es una entrada de la 9.3. Las tablas salen del SQL; el agente solo redacta el texto, por eso coinciden.»],
  clave: [el informe ya refleja las medidas que aprobamos hace un minuto.])

#paso("7", "Revisar y publicar",
  [En el chat: «acorta la 3.8». Luego *Editar* una frase a mano, *Exportar* a PDF y .docx y *Publicar en el PIMS* (versión 1.0, aprobada por el DPO).],
  [«Cada cambio queda en el historial: los del agente y los del revisor. Nada se publica sin la aprobación del DPO.»])

#paso("8", "Cualquier organización, cualquier plantilla",
  [*Organización*: subir el logo y cambiar el patrón del código; la portada cambia al instante. *Documentos → Subir plantilla .docx*, *Agregar a Documentos* y *Preparar con el agente*.],
  [«No está atado a la UNSA: sirve para otra organización y para sus propias plantillas.»])

#pase[«Falta lo más importante para un auditor: qué tan seguro es.»]

#acto("4", "Confianza", "Seguridad · Bitácora", "12:00–15:00", "Anexo 05 · Ley N.° 29733")

#paso("9", "Datos personales protegidos",
  [Preguntar con un DNI inventado: «¿El titular 12345678 tiene consentimiento?». El agente avisa que ocultó el dato antes de enviarlo al modelo.],
  [«El modelo solo ve conteos y agregados. El rol agente_ro es de solo lectura y ni siquiera puede leer las columnas con datos personales.»])

#paso("10", "Todo queda registrado",
  [*Indicadores → Guardar foto del mes* (pide confirmación). Luego *Acerca del agente → Bitácora*: lo que hizo el agente y lo que aprobó una persona.],
  [«Trazabilidad completa: cada propuesta, cada aprobación y cada documento publicado.»])

#paso("11", "Cierre",
  [Volver a *Resumen*.],
  [«El agente mide (9.1), propone mejoras (10.2) e informa a la dirección (9.3), y deja evidencia de cada cifra. Gracias; abrimos preguntas.»])

// ------------------------------------------------------------ CÓMO FUNCIONA
#pagebreak()
#text(font: display, size: 20pt, weight: "bold", fill: ink)[Cómo funciona por dentro]
#v(-4pt)
Interfaz en Next.js; el servidor calcula los indicadores con SQL sobre la base del PIMS en Supabase; el agente es
Claude con 8 herramientas que llaman a ese mismo SQL; lo que escribe queda como borrador o propuesta hasta que una
persona lo aprueba.

#grid(columns: (1fr, 1fr, 1fr), gutter: 8pt,
  tarjeta([Lectura], [#set text(8.8pt); `consultar_indicadores` \ `detalle_indicador` \ `ver_tendencia` \ `cruzar_indicadores` \ `simular_escenario` \ `consultar_medidas_correctivas` \ No cambian nada.], color: rgb("#2754C5")),
  tarjeta([Borrador], [#set text(8.8pt); `rellenar_plantilla` \ Escribe las secciones del documento; queda como borrador 0.x hasta que el DPO publica.]),
  tarjeta([Con aprobación], [#set text(8.8pt); `proponer_medida_correctiva` \ Crea la propuesta; solo se registra cuando una persona la aprueba.], color: ambar),
)

#grid(columns: (1fr, 1fr), gutter: 8pt,
  tarjeta([Qué sale de dónde], [
    #set text(8.8pt)
    #table(columns: (auto, 1fr), stroke: none, inset: (x: 0pt, y: 3.5pt), column-gutter: 8pt,
      table.hline(stroke: 0.5pt + line-c),
      [*Indicadores*], [SQL en vivo con `agente_ro`],
      table.hline(stroke: 0.5pt + line-c),
      [*Medidas*], [`app.medida_correctiva`],
      table.hline(stroke: 0.5pt + line-c),
      [*Documentos*], [`app.documento`],
      table.hline(stroke: 0.5pt + line-c),
      [*Bitácora*], [`app.bitacora`],
      table.hline(stroke: 0.5pt + line-c),
      [*Organización*], [`app.organizacion`],
    )
  ]),
  tarjeta([Si algo falla], [
    #set text(8.8pt)
    - *Modelo:* Claude → Gemini → plan B grabado con los mismos datos. El panel lo avisa.
    - *Analizar el mes* no usa el modelo: consulta la base real y registra las medidas definidas para nuestra base de demostración. No falla ni gasta créditos.
    - *Se desordenó la demo:* Acerca del agente → Reiniciar demostración.
  ], color: ambar),
)

// ------------------------------------------------------------ PREGUNTAS
#v(0.2em)
#text(font: display, size: 18pt, weight: "bold", fill: ink)[Preguntas probables]
#let qa(q, a) = block(breakable: false, width: 100%, fill: card-c, radius: 12pt, inset: (x: 12pt, y: 6pt), above: 0.5em, below: 0.5em, stroke: 0.5pt + rgb("#E4DCFC"))[
  #grid(columns: (36%, 1fr), column-gutter: 12pt,
    text(font: display, size: 10pt, weight: "semibold", fill: ink)[#q], text(9pt)[#a])
]
#qa([¿De dónde salen los datos?], [De la base del PIMS (esquema `demo` de Gestitel) en Supabase, poblada con datos sintéticos de la UNSA.])
#qa([¿Y si el modelo se equivoca en una cifra?], [Las cifras vienen de las herramientas (SQL). El modelo solo redacta; cada cifra tiene su evidencia.])
#qa([¿Las medidas las inventó el agente?], [Las 2 históricas son de revisiones anteriores. Las 4 del mes salen de «Analizar el mes», a partir de los indicadores críticos sin medida abierta; al preparar el informe el agente puede proponer otras.])
#qa([¿Y si conectamos otra base?], [Los indicadores se recalculan con el mismo SQL. El análisis mensual de la demo está definido para nuestros datos; con una base real ese paso lo haría el agente con Claude, como ya hace al preparar el informe.])
#qa([¿Qué datos personales ve el modelo?], [Ninguno: solo conteos y agregados. El rol de base de datos no puede leer esas columnas y el chat oculta DNI, correos y teléfonos.])
#qa([¿Qué pasa sin internet o sin cuota?], [El agente avisa y usa el plan B grabado; los indicadores se siguen calculando desde la base.])
#qa([¿Por qué no edita el .docx original?], [Recreamos cada plantilla en nuestro modelo para controlar el formato y exportar a PDF y .docx de forma consistente.])
#qa([¿Cómo se relaciona con otros grupos?], [Lee los módulos de Riesgos, Documentos, ARCO e Incidentes, y avisa a Acciones Correctivas (Grupo 6) al aprobar una medida.])
