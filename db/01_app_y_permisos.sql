-- Esquema propio del Agente de Indicadores y permisos de mínimo privilegio.
-- Se ejecuta como pims_admin (dueño de los esquemas demo y app).
BEGIN;

CREATE SCHEMA IF NOT EXISTS app;

CREATE TABLE IF NOT EXISTS app.organizacion (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  datos jsonb NOT NULL,
  logo text,
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_por text
);

CREATE TABLE IF NOT EXISTS app.plantilla (
  id text PRIMARY KEY,
  nombre text NOT NULL,
  clausula text,
  origen text NOT NULL DEFAULT 'subida' CHECK (origen IN ('curso', 'subida')),
  archivo text,
  definicion jsonb NOT NULL,
  creado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.documento (
  id text PRIMARY KEY,
  estado text NOT NULL DEFAULT 'vacio' CHECK (estado IN ('vacio', 'borrador', 'publicado')),
  secciones jsonb NOT NULL DEFAULT '{}',
  historial jsonb NOT NULL DEFAULT '[]',
  actualizado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.medida_correctiva (
  id text PRIMARY KEY,
  kpi_key text NOT NULL,
  estado text NOT NULL CHECK (estado IN ('propuesta', 'en_curso', 'cerrada', 'rechazada')),
  datos jsonb NOT NULL,
  decidido_por text,
  decidido_en timestamptz,
  creado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.bitacora (
  id bigserial PRIMARY KEY,
  cuando timestamptz NOT NULL DEFAULT now(),
  que text NOT NULL,
  quien text NOT NULL
);

-- ── Permisos ──
-- agente_ro: lo usa el LLM a través de las herramientas. Solo lectura y SIN columnas con datos personales.
-- agente_app: lo usa la aplicación. Igual que agente_ro, más escribir la foto mensual y el esquema app.
REVOKE ALL ON SCHEMA demo, app FROM PUBLIC;
GRANT USAGE ON SCHEMA demo, app TO agente_ro, agente_app;

DO $$
DECLARE
  t record;
  cols text;
  pii jsonb := '{
    "auth_user": ["password","username","first_name","last_name","email"],
    "core_consent": ["data_subject_id","data_subject_name","email","phone","ip_address","evidence_file","evidence_file_name","evidence_url","evidence_hash"],
    "core_consenthistory": ["actor"],
    "core_arcorequest": ["applicant_first_names","applicant_last_names","applicant_doc_number","applicant_address","applicant_district","applicant_province","applicant_department","applicant_phone","applicant_mobile","applicant_email","applicant_portability_email","rep_first_names","rep_last_names","rep_doc_number","rep_address","rep_district","rep_province","rep_department","rep_phone","rep_mobile","rep_email"],
    "core_arcohistory": ["actor"],
    "core_incident": ["rep_document_number","rep_first_name","rep_last_name_p","rep_last_name_m","rep_phone","rep_email","dpo_contact_name","dpo_contact_email","dpo_contact_phone"],
    "core_securitylog": ["username","ip_address"],
    "core_incidentrecipient": ["email"]
  }';
BEGIN
  FOR t IN SELECT c.relname FROM pg_class c WHERE c.relnamespace = 'demo'::regnamespace AND c.relkind = 'r' LOOP
    EXECUTE format('REVOKE ALL ON demo.%I FROM agente_ro, agente_app', t.relname);
    IF pii ? t.relname THEN
      SELECT string_agg(quote_ident(attname), ', ') INTO cols FROM pg_attribute
       WHERE attrelid = ('demo.' || quote_ident(t.relname))::regclass AND attnum > 0 AND NOT attisdropped
         AND NOT (attname = ANY (ARRAY(SELECT jsonb_array_elements_text(pii -> t.relname))));
      EXECUTE format('GRANT SELECT (%s) ON demo.%I TO agente_ro, agente_app', cols, t.relname);
    ELSE
      EXECUTE format('GRANT SELECT ON demo.%I TO agente_ro, agente_app', t.relname);
    END IF;
  END LOOP;
END $$;

GRANT INSERT ON demo.core_dashboardsnapshot TO agente_app;
-- Solo para el botón «Reiniciar demostración» (borra la foto del mes en curso)
GRANT DELETE ON demo.core_dashboardsnapshot TO agente_app;
GRANT USAGE ON SEQUENCE demo.core_dashboardsnapshot_id_seq TO agente_app;

GRANT SELECT ON ALL TABLES IN SCHEMA app TO agente_ro;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA app TO agente_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA app TO agente_app;

COMMIT;
