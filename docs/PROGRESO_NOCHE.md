# Progreso del trabajo autónomo (noche del 3 al 4 dic 2026)

Plan completo: /home/jhonaq/.claude/plans/agile-coalescing-dolphin-of-43a779ee-220c-43c6-a9c7-67be5260c31c.md
Regla: al reanudar, leer este archivo, seguir con la primera tarea `[ ]` y marcarla `[x]` al terminar.

## Dónde me quedé
Fase 1 completa (hojas A4 paginadas, export PDF y .docx verificados con LibreOffice). Sigue la fase 2: organización.

## Fase 0: preparación
- [x] Commit del rediseño de la interfaz
- [x] Keys de Gemini en frontend/.env.local (GEMINI_API_KEY y GEMINI_API_KEY_BACKUP) y prueba
- [x] Dependencias: pg, docx, jszip
- [x] Archivo de progreso, cron de reanudación e inhibidor de suspensión

## Fase 1: recreaciones fieles de las plantillas
- [x] Convertir las plantillas del profe a PDF y capturas de referencia
- [x] Modelo de documento (src/lib/docs) y componente de hoja A4 común
- [x] Informe 9.3 con todas las entradas de la cláusula 9.3
- [x] Formulario de medidas correctivas recreado
- [x] Política §4.1 y Plan de capacitación recreados
- [x] Exportar a PDF (impresión) y .docx (librería docx)
- [x] Comparación visual contra los originales
- [x] Commit de la fase 1

## Fase 2: organización
- [ ] Esquema app y tabla app.organizacion en Supabase
- [ ] Pantalla Organización (logo, codificación, cargos)
- [ ] Documentos usan los datos de la organización
- [ ] Commit de la fase 2

## Fase 3: subir plantillas
- [ ] Tabla app.plantilla y API de subida (.docx → nuestro modelo)
- [ ] Interfaz de subida con vista previa
- [ ] Commit de la fase 3

## Fase 4: backend real
- [ ] Dump del PIMS cargado en Supabase (esquema demo)
- [ ] Datos sintéticos UNSA + 6 fotos mensuales
- [ ] Roles agente_ro / agente_rw y DATABASE_URL por el pooler
- [ ] 20 KPIs en SQL
- [ ] Herramientas del agente (function calling de Gemini)
- [ ] /api/agent con SSE y plan B
- [ ] Interfaz leyendo la API real
- [ ] Commit de la fase 4

## Fase 5: verificación y pulido
- [ ] tsc, lint y build sin errores
- [ ] Recorrido E2E en Playwright (claro, oscuro, móvil) con Gemini real
- [ ] Correcciones visuales
- [ ] README, guion de demo de 15 min, LEEME_PLAN_GRUPO8.md
- [ ] Resumen final en este archivo y borrar el cron
