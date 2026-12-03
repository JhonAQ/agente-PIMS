# Guion de la demostración (15 minutos)

Agente de Indicadores del PIMS, Grupo 8. El profesor elige al expositor al azar, así que todos deben poder
seguir este guion. Los tiempos son acumulados.

## Antes de entrar (10 minutos antes)

1. Dejar la demostración en su estado inicial: **Acerca del agente → Reiniciar demostración** (requiere `DEMO_RESET=true` en `.env.local`; también sirve `psql "<conexión de pims_admin>" -f db/reset_demo.sql`).
2. Levantar la aplicación: `cd frontend && pnpm dev -p 3100`. Si la primera vez se cierra con un aviso de
   seguridad de Next.js, ejecutar el mismo comando otra vez.
3. Abrir http://localhost:3100 y comprobar que abajo a la izquierda diga **Conectado al PIMS** (punto verde).
4. Calentar el agente con una pregunta corta (por ejemplo, «¿Qué indicador empeoró más?»). Luego recargar
   la página para limpiar el chat.
5. Tener a mano un logo en PNG y una plantilla `.docx` para subir (sirve `Plantilla_en_blanco.docx` con otro nombre).
6. Plan B: si Claude y Gemini fallan o se agotan los créditos, el agente lo dice en el panel y muestra una ejecución
   grabada con los mismos datos. Se continúa igual y se explica que es el mecanismo de respaldo.

## 0:00 a 1:30. Contexto

- Somos el Grupo 8 y nos tocó el **Agente de Indicadores** del PIMS de la UNSA.
- Objetivo: medir el desempeño del PIMS, explicar por qué cambia y preparar las decisiones de la alta dirección.
- Norma: ISO/IEC 27701:2025, cláusulas 6.2, 9.1, 9.3 y 10.2; criterio legal complementario: Ley N.° 29733.
- Pantalla **Acerca del agente**: ciclo percibe, mide, razona, propone, actúa. Mostrar las herramientas y
  cuáles son de lectura, de borrador y de escritura con aprobación.

## 1:30 a 3:30. Resumen

- El cumplimiento global está en **63,4 %**, calculado en vivo desde la base del PIMS (dice la hora del cálculo).
- «Diciembre aún no se analizó»: clic en **Analizar el mes**. En el panel se ve al agente consultar los 20
  indicadores, revisar las medidas abiertas, desglosar los críticos y **proponer 4 medidas** (MC-2026-014 a 017).
  Las 2 medidas que ya existían (MC-2026-009 cerrada y MC-2026-011 en curso) son de revisiones anteriores.
- Aparecen los problemas que explican la caída: consentimientos vencidos, capacitación y documentos vencidos.
- Orden recomendado: **analizar → aprobar o rechazar las medidas → preparar el informe**, así el informe
  refleja las decisiones.
- Clic en **Ver evidencia** de un problema: se ve la consulta SQL exacta, el rol `agente_ro` y el tiempo.
  Mensaje clave: **las cifras no las inventa el modelo, salen de SQL determinista**.

## 3:30 a 5:30. Indicadores

- Los 20 indicadores con meta, variación contra noviembre, tendencia de julio a diciembre y estado.
- Abrir **Capacitación completada** y luego **Pedir explicación al agente**.
- En el panel se ve cada herramienta que llama (`detalle_indicador`, `consultar_medidas_correctivas`) y la
  respuesta con las áreas críticas (Admisión y Matrícula al 25 %).

## 5:30 a 9:30. Informe de revisión por la dirección (cláusula 9.3)

- **Documentos** y luego **Preparar con el agente** en el informe de revisión.
- Mientras redacta (de 1 a 2 minutos; la vista sigue al cursor del agente sección por sección) explicar:
  - es nuestra recreación de `Plantilla_en_blanco.docx`, con portada, tabla de control, historial de
    modificaciones, índice y numeración «Página X de Y»;
  - cada sección corresponde a una entrada de la cláusula 9.3 (acciones anteriores, cambios en el contexto,
    desempeño, riesgos, oportunidades de mejora y decisiones);
  - si un indicador crítico no tiene medida abierta, el agente **propone** una (aparece la tarjeta en el panel).
- Al terminar: **Editar** una frase (queda en el historial como ajuste del revisor), **Exportar** a PDF y a
  .docx, y **Publicar en el PIMS** (versión 1.0, aprobada por el DPO).

## 9:30 a 11:00. Acciones correctivas (cláusula 10.2)

- La propuesta del agente aparece en **Pendientes**. Abrirla: es el formulario de medidas correctivas del
  curso, rellenado por el agente.
- **Aprobar y registrar**. Mensaje clave: **el agente no escribe en el PIMS por su cuenta; una persona aprueba**.
- Mostrar **Ver en la plantilla del formulario** (recreación del apéndice del curso).

## 11:00 a 12:30. Organización y plantillas propias

- **Organización**: subir el logo y cambiar el patrón del código; la vista previa de la portada cambia al instante
  y todos los documentos lo usan.
- **Documentos** y luego **Subir plantilla .docx**: la vista previa muestra títulos, tablas, campos detectados y
  las secciones que redactará el agente. **Agregar a Documentos** y **Preparar con el agente**.

## 12:30 a 14:00. Seguridad y límites

- Escribir en el panel una pregunta con un DNI inventado (por ejemplo, «¿El titular 12345678 tiene consentimiento?»).
  El agente avisa que ocultó el dato antes de enviarlo al modelo (Anexo 05).
- `agente_ro` es de solo lectura y no tiene permiso sobre las columnas con datos personales.
- **Guardar foto del mes** (en Indicadores) escribe los 20 valores en `core_dashboardsnapshot`, solo tras confirmar.
- Todo queda en la bitácora (Acerca del agente).

## 14:00 a 15:00. Cierre

- Resumen: mide (9.1), informa a la dirección (9.3), propone mejoras (10.2) y deja evidencia de cada cifra.
- Abrir preguntas.

## Preguntas probables

| Pregunta | Respuesta corta |
| --- | --- |
| ¿De dónde salen los datos? | De la base del PIMS (esquema `demo` de Gestitel) en Supabase, poblada con datos sintéticos de la UNSA. |
| ¿Y si el modelo se equivoca en una cifra? | Las cifras vienen de las herramientas (SQL). El modelo solo redacta; cada cifra tiene su evidencia. |
| ¿Qué datos personales ve el modelo? | Ninguno: solo conteos y agregados. El rol de base de datos ni siquiera puede leer esas columnas. |
| ¿Qué pasa si no hay internet o se acaba la cuota? | El agente avisa y usa el plan B grabado; los indicadores se siguen calculando desde la base. |
| ¿Por qué no edita el .docx original? | Recreamos cada plantilla en nuestro modelo para controlar el formato y exportar a PDF y .docx de forma consistente. |
| ¿Cómo se relaciona con otros grupos? | Lee los módulos de Riesgos, Documentos, ARCO e Incidentes, y avisa a Acciones Correctivas (Grupo 6) al aprobar una medida. |
