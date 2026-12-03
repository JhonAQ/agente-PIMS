# Agente de Indicadores del PIMS (Grupo 8)

Aplicación Next.js que mide el desempeño del PIMS de la UNSA según ISO/IEC 27701:2025 y la Ley N.° 29733.
Calcula los 20 indicadores del PIMS desde la base de datos, explica por qué cambian, redacta los documentos
del curso sobre nuestras recreaciones de las plantillas y propone medidas correctivas que una persona aprueba.

Cláusulas que cubre: 6.2 (objetivos), 9.1 (seguimiento y medición), 9.3 (revisión por la dirección) y
10.2 (no conformidad y acción correctiva).

## Arquitectura

```mermaid
flowchart LR
  UI["Interfaz Next.js<br/>Resumen, Indicadores, Acciones,<br/>Documentos, Organización"]
  API["Rutas /api<br/>indicadores, agent (SSE), acciones,<br/>documentos, plantillas, foto, bitácora"]
  AG["Agente<br/>Claude (respaldo Gemini) + 8 herramientas"]
  RO[("Supabase · esquema demo<br/>PIMS Gestitel<br/>rol agente_ro: solo lectura,<br/>sin columnas con datos personales")]
  APP[("Supabase · esquema app<br/>organización, plantillas, documentos,<br/>medidas, bitácora<br/>rol agente_app")]
  UI --> API
  API --> AG
  AG -->|SQL de solo lectura| RO
  API -->|lectura y escritura propia| APP
  API -->|foto mensual, tras confirmar| RO
```

- Los 20 indicadores se calculan con SQL determinista (`src/lib/indicadores/sql.ts`). El modelo nunca inventa cifras: las pide a las herramientas.
- El modelo solo recibe conteos y agregados. El rol `agente_ro` no tiene permiso sobre las columnas con datos personales, y la pregunta del usuario se enmascara (DNI, correo, teléfono) antes de enviarla (Anexo 05).
- `proponer_medida_correctiva` solo deja una propuesta; registrarla requiere la aprobación del DPO en la interfaz.
- Modelo: Claude Sonnet 5.5 sin razonamiento entre herramientas (el más rápido y estable en nuestras pruebas: unos 100 s por informe completo), con Claude Opus 5.5 de respaldo. Si Claude no responde, se usa Gemini.
- Plan B: si ningún modelo responde o se agotan los créditos, el agente lo avisa y reproduce una ejecución grabada con los mismos datos.

## Cómo levantarlo

Requisitos: Node 22 o superior, pnpm y acceso a la base del PIMS en Supabase.

```bash
cd frontend
pnpm install
cp .env.example .env.local   # completar los valores (no se suben a git)
pnpm dev -p 3100             # http://localhost:3100
```

Variables de `.env.local` (solo los nombres; los valores los tiene el grupo):

| Variable | Para qué |
| --- | --- |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL` | Clave de Claude y URL base del proveedor (vacía para la API de Anthropic) |
| `ANTHROPIC_MODEL` | Opcional. Modelo principal (por defecto `claude-sonnet-5-5`, respaldo `claude-opus-5-5`) |
| `GEMINI_API_KEY`, `GEMINI_API_KEY_BACKUP` | Claves de Gemini, respaldo si Claude falla |
| `GEMINI_AGENT_MODEL` | Opcional. Modelo de Gemini de respaldo (por defecto `gemini-3-flash-preview`) |
| `DATABASE_URL` | Conexión con el rol `agente_ro` (pooler de Supabase) |
| `DATABASE_URL_APP` | Conexión con el rol `agente_app` (esquema `app` y foto mensual) |
| `PIMS_ADMIN_PASSWORD` | Solo para los scripts de `db/` (no lo usa la aplicación) |

Sin `DATABASE_URL` la aplicación funciona con los datos de demostración del catálogo y lo indica en la barra lateral.

## Base de datos

| Archivo | Qué hace |
| --- | --- |
| `db/seed_unsa.sql` | Datos sintéticos de la UNSA en el esquema `demo` (fechas relativas a hoy) |
| `db/01_app_y_permisos.sql` | Esquema `app` y permisos de los roles `agente_ro` y `agente_app` |
| `db/reset_demo.sql` | Deja la demostración en su estado inicial (correr antes de presentar) |

```bash
psql "<conexión de pims_admin>" -f db/reset_demo.sql
```

## Comprobaciones

```bash
npx tsc --noEmit
npx eslint src
npx next build
```
