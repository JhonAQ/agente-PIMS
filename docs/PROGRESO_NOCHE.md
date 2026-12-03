# Progreso del trabajo autónomo (noche del 3 al 4 dic 2026)

Plan completo: /home/jhonaq/.claude/plans/agile-coalescing-dolphin-of-43a779ee-220c-43c6-a9c7-67be5260c31c.md
Regla: al reanudar, leer este archivo, seguir con la primera tarea `[ ]` y marcarla `[x]` al terminar.

## Dónde me quedé
Inicio. Fase 0.

## Fase 0: preparación
- [ ] Commit del rediseño de la interfaz
- [ ] Keys de Gemini en frontend/.env.local (GEMINI_API_KEY y GEMINI_API_KEY_BACKUP) y prueba
- [ ] Dependencias: pg, docx, jszip
- [x] Archivo de progreso, cron de reanudación e inhibidor de suspensión

## Fase 1: recreaciones fieles de las plantillas
- [ ] Convertir las plantillas del profe a PDF y capturas de referencia
- [ ] Modelo de documento (src/lib/docs) y componente de hoja A4 común
- [ ] Informe 9.3 con todas las entradas de la cláusula 9.3
- [ ] Formulario de medidas correctivas recreado
- [ ] Política §4.1 y Plan de capacitación recreados
- [ ] Exportar a PDF (impresión) y .docx (librería docx)
- [ ] Comparación visual contra los originales
- [ ] Commit de la fase 1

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
