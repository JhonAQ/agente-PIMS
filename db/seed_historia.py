#!/usr/bin/env python3
"""Historia sintética del PIMS de la UNSA, de 2023 a 2026 (datos FICTICIOS).

Genera db/seed_historia.sql. Se ejecuta DESPUÉS de seed_unsa.sql y se puede repetir.
El profesor pidió que el PIMS «parezca que lleva al menos tres años caminando».

Línea de tiempo (hipotética, como la planteó el profesor):
  2020  Política de privacidad v1 (primera implementación del PIMS).
  2023  Recertificación: política v2, auditoría externa, tablero de indicadores mensual.
  2024  Año de consolidación: suben casi todos los indicadores.
  2025  Mejor año del PIMS.
  2026  Transición a ISO/IEC 27701:2025 (política v3). Los requisitos nuevos bajan el
        cumplimiento y el segundo semestre empeora (es lo que analiza la demostración).

Regla: NINGÚN indicador de diciembre 2026 cambia de valor. Por eso:
  - ARCO, bitácora y fotos mensuales: los indicadores usan ventanas de 30 días o 6 meses.
  - Auditorías anteriores: sus acciones están cerradas o aún no vencen.
  - Incidentes 2023–2025: su promedio de resolución es exactamente 6,5 días, igual que el actual.
  - Capacitaciones anteriores: solo el catálogo de cursos dictados, sin asignaciones.
  - Documentos: versiones en core_documentversion (el indicador mira core_document).

Uso: python3 db/seed_historia.py && psql "$PIMS_ADMIN_URL" -f db/seed_historia.sql
"""
import json
import random
from datetime import date, datetime, timedelta
from pathlib import Path

random.seed(2023)
OUT = []


class Raw:
    def __init__(self, s):
        self.s = s


def q(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, Raw):
        return v.s
    if isinstance(v, (date, datetime)):
        return f"'{v.isoformat()}'"
    if isinstance(v, (dict, list)):
        return "'" + json.dumps(v, ensure_ascii=False).replace("'", "''") + "'::jsonb"
    return "'" + str(v).replace("'", "''") + "'"


def ins(table, rows, schema="demo"):
    if not rows:
        return
    cols = list(rows[0].keys())
    for k in range(0, len(rows), 300):
        chunk = rows[k : k + 300]
        vals = ",\n".join("(" + ",".join(q(r[c]) for c in cols) + ")" for r in chunk)
        OUT.append(f"INSERT INTO {schema}.{table} ({', '.join(cols)}) VALUES\n{vals};")


def ts(d, h=10):
    return datetime(d.year, d.month, d.day, h, random.randint(0, 59)).isoformat() + "-05:00"


def rand_day(y, m0=1, m1=12):
    m = random.randint(m0, m1)
    return date(y, m, random.randint(1, 28))


def base(d):
    return {"created_at": ts(d), "updated_at": ts(d), "is_deleted": False}


NOMBRES = ["Ana", "Luis", "María", "Jorge", "Rosa", "Carlos", "Lucía", "Miguel", "Elena", "José", "Patricia", "Raúl", "Silvia", "Diego", "Carmen", "Víctor", "Gabriela", "Fernando", "Teresa", "Óscar"]
APELLIDOS = ["Quispe", "Mamani", "Huamán", "Flores", "Condori", "Chávez", "Rodríguez", "Vargas", "Delgado", "Zúñiga", "Paredes", "Salas", "Medina", "Valdivia", "Cáceres", "Linares", "Begazo", "Núñez"]

# ─────────────────────────── 1. Fotos mensuales del tablero: ene 2023 a jun 2026 ───────────────────────────
# Puntos de control: ene-2023, dic-2023, dic-2024, dic-2025, jun-2026. Julio 2026 ya existe en seed_unsa.
KEYS = {  # kpi: (ene23, dic23, dic24, dic25, jun26, decimales)
    "risk_evaluation_coverage": (55, 72, 86, 93, 92, 0),
    "risk_treatment_coverage": (50, 65, 76, 82, 79, 0),
    "risk_avg_reduction": (18, 24, 29, 33, 31, 0),
    "risk_chronic": (9, 6, 4, 2, 3, 0),
    "risk_needs_review": (12, 6, 3, 1, 2, 0),
    "compliance_global": (48.0, 58.0, 67.0, 72.0, 68.5, 1),
    "soa_coverage": (60, 72, 84, 90, 86, 0),
    "soa_orphan_controls": (22, 15, 8, 4, 4, 0),
    "audit_overdue_actions": (6, 4, 2, 1, 1, 0),
    "documents_current": (70, 82, 93, 95, 90, 0),
    "arcop_ontime_rate": (82, 90, 97, 100, 100, 0),
    "arcop_avg_days": (16.5, 13.8, 10.2, 8.1, 8.2, 1),
    "incident_avg_resolution_days": (9.5, 8.5, 6.5, 4.8, 7.6, 1),
    "consent_active_rate": (76.0, 84.0, 91.0, 93.0, 89.5, 1),
    "data_asset_evaluation_coverage": (40, 55, 68, 78, 79, 0),
    "training_completion_rate": (52, 70, 84, 88, 80, 0),
    "training_avg_score": (71, 74, 77, 79, 79, 0),
    "staff_without_training": (22, 12, 5, 2, 3, 0),
    "security_active_users_30d": (58, 64, 70, 74, 71, 0),
}
ANCHORS = [0, 11, 23, 35, 41]  # índice del mes desde ene-2023
months = [date(2023 + i // 12, i % 12 + 1, 1) for i in range(42)]  # ene-2023 … jun-2026
snaps = []
for key, (*pts, dec) in KEYS.items():
    for i, m in enumerate(months):
        for a in range(4):
            if ANCHORS[a] <= i <= ANCHORS[a + 1]:
                t = (i - ANCHORS[a]) / (ANCHORS[a + 1] - ANCHORS[a])
                v = pts[a] + (pts[a + 1] - pts[a]) * t
                break
        if i not in ANCHORS:
            v += random.uniform(-1, 1) * (0.4 if dec else 0.8) * (1 if abs(pts[0]) > 15 else 0.3)
        # Febrero y marzo: ingresa personal nuevo y baja la capacitación
        if key == "training_completion_rate" and m.month in (2, 3):
            v -= 4
        if key == "staff_without_training" and m.month in (2, 3):
            v += 3
        v = round(v, dec) if dec else int(round(max(v, 0)))
        if key.endswith("_rate") or key.endswith("coverage") or key in ("documents_current", "security_active_users_30d"):
            v = min(v, 100)
        snaps.append({"month": m, "kpi_key": key, "value": v, "has_data": True, "captured_at": ts(m + timedelta(days=30), 3)})
    del key
for m in months:
    snaps.append({"month": m, "kpi_key": "security_failed_logins_30d", "value": random.choice([2, 3, 4, 5, 6, 7, 8, 9, 11, 12] if m.year == 2023 else [1, 2, 3, 3, 4, 5, 6]), "has_data": True, "captured_at": ts(m + timedelta(days=30), 3)})
OUT.append("DELETE FROM demo.core_dashboardsnapshot WHERE month < '2026-07-01';")
ins("core_dashboardsnapshot", snaps)

# ─────────────────────────── 2. Auditorías 2023–2025 ───────────────────────────
OUT.append("DELETE FROM demo.core_auditactionplan WHERE id >= 100; DELETE FROM demo.core_auditfinding WHERE id >= 100; DELETE FROM demo.core_audit WHERE id >= 100;")
AUDITS = [
    # (id, código, tipo, nombre, inicio, fin, auditor, hallazgos[(clase, descripción, evidencia, plan, responsable, vence, estado, avance)])
    (101, "AUD-2023-01", "I", "Auditoría interna del PIMS 2023 (previa a la recertificación)", date(2023, 3, 6), date(2023, 3, 24), "Auditor líder interno", [
        ("N", "La política de privacidad v1 (2020) no cubre el tratamiento de datos en la plataforma virtual", "Revisión de la política y entrevista al DPO", "Actualizar la política a la versión 2", "Oficial de Protección de Datos", date(2023, 5, 31), "C", 100),
        ("N", "No existe registro de actividades de tratamiento para Bienestar Universitario", "Muestreo de 12 tratamientos", "Levantar el registro de actividades de Bienestar", "Bienestar Universitario", date(2023, 6, 30), "C", 100),
        ("N", "Solicitudes ARCO respondidas fuera del plazo legal (5 de 14)", "Expedientes ARCO 2022", "Procedimiento ARCO con plazos y alertas", "Secretaría General", date(2023, 5, 15), "C", 100),
        ("O", "Consentimientos de matrícula sin registro de la versión del aviso de privacidad", "Muestreo de 40 consentimientos", "Agregar la versión del aviso al formulario", "Oficina de Tecnologías de la Información", date(2023, 7, 31), "C", 100),
        ("O", "Personal de Admisión sin capacitación en protección de datos", "Lista de asistencia 2022", "Curso obligatorio para Admisión", "Oficina de Recursos Humanos", date(2023, 6, 30), "C", 100),
        ("M", "Centralizar las evidencias del PIMS en un solo repositorio", "Observación del equipo auditor", "Repositorio documental en el PIMS", "Oficial de Protección de Datos", date(2023, 9, 30), "C", 100),
    ]),
    (102, "AUD-2023-02", "E", "Auditoría externa de recertificación 2023", date(2023, 10, 9), date(2023, 10, 13), "Organismo certificador (auditor externo)", [
        ("N", "Controles del Anexo A aplicados sin evaluación de riesgo que los justifique", "Declaración de aplicabilidad v2", "Vincular cada control con su riesgo", "Responsable de Seguridad de la Información", date(2024, 1, 31), "C", 100),
        ("O", "Indicadores del PIMS sin metas aprobadas por la dirección", "Acta de revisión por la dirección 2022", "Aprobar metas de los 20 indicadores", "Oficial de Protección de Datos", date(2023, 12, 15), "C", 100),
        ("M", "Medir mensualmente el desempeño del PIMS", "Recomendación del auditor", "Tablero de indicadores con foto mensual", "Oficina de Tecnologías de la Información", date(2024, 1, 31), "C", 100),
    ]),
    (103, "AUD-2024-01", "I", "Auditoría interna del PIMS 2024", date(2024, 4, 8), date(2024, 4, 26), "Auditor líder interno", [
        ("N", "Evaluaciones de impacto (EIPD) pendientes en 9 activos con datos personales", "Inventario de activos", "Completar las EIPD pendientes", "Oficial de Protección de Datos", date(2024, 8, 31), "C", 100),
        ("O", "Incidentes de Biblioteca registrados sin causa raíz", "Registro de incidentes 2023", "Formato de análisis de causa raíz", "Biblioteca Central", date(2024, 7, 31), "C", 100),
        ("O", "Contratos con proveedores de TI sin cláusula de confidencialidad de datos", "Muestreo de 8 contratos", "Adenda de confidencialidad", "Oficina de Contabilidad", date(2024, 9, 30), "C", 100),
        ("M", "Automatizar el aviso de consentimientos por vencer", "Observación del equipo auditor", "Alerta 30 días antes del vencimiento", "Oficina de Tecnologías de la Información", date(2024, 10, 31), "C", 100),
    ]),
    (104, "AUD-2024-02", "E", "Auditoría externa de seguimiento 2024", date(2024, 10, 14), date(2024, 10, 16), "Organismo certificador (auditor externo)", [
        ("O", "Revisión por la dirección sin análisis de tendencias de los indicadores", "Acta de revisión por la dirección 2024", "Incluir tendencias en el informe 9.3", "Oficial de Protección de Datos", date(2024, 12, 20), "C", 100),
        ("M", "Ampliar la capacitación al personal docente", "Plan de capacitación 2024", "Curso virtual para docentes", "Oficina de Recursos Humanos", date(2025, 3, 31), "C", 100),
    ]),
    (105, "AUD-2025-01", "I", "Auditoría interna del PIMS 2025", date(2025, 4, 7), date(2025, 4, 25), "Auditor líder interno", [
        ("O", "Copias de respaldo de expedientes de personal sin prueba de restauración", "Bitácora de respaldos", "Prueba semestral de restauración", "Oficina de Tecnologías de la Información", date(2025, 7, 31), "C", 100),
        ("O", "Fotos de estudiantes en la web sin consentimiento de uso de imagen", "Revisión del portal institucional", "Retirar fotos y pedir consentimiento", "Oficina de Matrícula", date(2025, 6, 30), "C", 100),
        ("M", "Unificar el registro de consentimientos de Admisión y Matrícula", "Observación del equipo auditor", "Registro único de consentimientos", "Oficina de Tecnologías de la Información", None, "A", 0),
    ]),
    (106, "AUD-2025-02", "E", "Auditoría externa de seguimiento 2025", date(2025, 10, 13), date(2025, 10, 15), "Organismo certificador (auditor externo)", [
        ("O", "Plan de transición a ISO/IEC 27701:2025 sin responsables ni fechas", "Plan de trabajo 2026", "Plan de transición con cronograma", "Oficial de Protección de Datos", date(2026, 2, 28), "C", 100),
        ("M", "Registrar el tiempo de atención de incidentes por área", "Recomendación del auditor", "Campo de área en el registro de incidentes", "Oficina de Tecnologías de la Información", None, "A", 45),
    ]),
]
audits, findings, plans = [], [], []
fid = pid = 101
for aid, code, typ, name, start, end, lead, items in AUDITS:
    audits.append({"id": aid, **base(start), "audit_code": code, "audit_type": typ, "name": name, "scope": "PIMS UNSA: tratamientos de datos personales de estudiantes, postulantes y personal",
                   "objective": "Verificar la conformidad con ISO/IEC 27701 y la Ley N.° 29733", "start_date": start, "end_date": end, "lead_auditor": lead, "status": "C", "progress": 100, "created_by_id": 1})
    for pos, (cls, desc, ev, plan, resp, due, st, prog) in enumerate(items, 1):
        findings.append({"id": fid, "classification": cls, "description": desc, "evidence": ev, "position": pos, "audit_id": aid})
        # Las dos acciones abiertas aún no vencen: se expresan relativas a hoy (no cambian «acciones vencidas»)
        due_v = due if due else Raw(f"current_date + {75 if prog == 0 else 40}")
        closed = Raw(f"'{(due - timedelta(days=random.randint(3, 20))).isoformat()}'::date") if st == "C" else None
        plans.append({"id": pid, "action_plan": plan, "responsible": resp, "due_date": due_v, "status": st, "progress": prog, "closed_at": closed, "position": pos, "finding_id": fid})
        fid += 1
        pid += 1
ins("core_audit", audits)
ins("core_auditfinding", findings)
ins("core_auditactionplan", plans)

# ─────────────────────────── 3. Solicitudes ARCO 2023–2025 (fuera de la ventana de 6 meses) ───────────────────────────
OUT.append("DELETE FROM demo.core_arcorequest WHERE case_code ~ '^ARCO-202[345]-';")
arco = []
for year, n, mean, late in [(2023, 38, 15.5, 6), (2024, 46, 11.0, 2), (2025, 52, 8.5, 0)]:
    for k in range(n):
        rec = rand_day(year, 1, 11 if year == 2025 else 12)
        d = max(3, int(random.gauss(mean, 3)))
        if k < late:
            d = random.randint(22, 30)
        else:
            d = min(d, 20)
        arco.append({**base(rec), "case_code": f"ARCO-{year}-{k + 1:03d}", "channel": random.choice(["W", "M", "C"]), "applicant_first_names": random.choice(NOMBRES), "applicant_last_names": f"{random.choice(APELLIDOS)} {random.choice(APELLIDOS)}",
                     "applicant_doc_type": "DNI", "applicant_doc_number": f"7{random.randint(1000000, 9999999)}", "has_representative": False, "right_type": random.choice(["A", "A", "R", "C", "O"]),
                     "treatment": random.choice(["Matrícula", "Matrícula", "Admisión", "Bienestar", "Biblioteca", "Gestión de personal"]), "description": "Solicitud del titular", "responsible": "Secretaría General", "priority": "M",
                     "status": "R", "reception_datetime": ts(rec, 9), "sla_days": 20, "response_datetime": ts(rec + timedelta(days=d), 16), "response_notes": "Atendida", "created_by_id": 1})
ins("core_arcorequest", arco)

# ─────────────────────────── 4. Incidentes 2023–2025 (promedio exacto de 6,5 días) ───────────────────────────
OUT.append("DELETE FROM demo.core_incident WHERE incident_code ~ '^INC-202[345]-';")
INC = {
    2023: [(11, "Oficina de Admisión", "Lista de ingresantes publicada con DNI y notas"), (10, "Bienestar Universitario", "Fichas socioeconómicas en carpeta compartida pública"), (9, "Oficina de Matrícula", "Constancias de matrícula enviadas al estudiante equivocado"),
           (9, "Oficina de Recursos Humanos", "Planilla impresa olvidada en sala de reuniones"), (8, "Oficina de Tecnologías de la Información", "Servidor de pruebas con copia real de la base académica"), (8, "Biblioteca Central", "Cuenta de biblioteca compartida entre estudiantes"),
           (7, "Secretaría General", "Expediente de grado extraviado en traslado"), (6, "Oficina de Contabilidad", "Correo masivo con destinatarios visibles")],  # suma 68 → 8,5 días
    2024: [(9, "Oficina de Matrícula", "Error de permisos en el sistema académico expuso horarios con DNI"), (8, "Oficina de Tecnologías de la Información", "Ataque de phishing a cuentas institucionales"), (7, "Bienestar Universitario", "Resultados de tamizaje de salud enviados sin cifrar"),
           (7, "Oficina de Admisión", "Formulario de inscripción sin HTTPS en un subdominio"), (6, "Oficina de Recursos Humanos", "Legajo de exdocente accesible a personal no autorizado"), (6, "Biblioteca Central", "Registro de visitas en papel sin custodia"),
           (5, "Secretaría General", "Resolución con datos personales publicada en el portal de transparencia"), (4, "Oficina de Contabilidad", "Laptop con planillas robada (disco cifrado)")],  # suma 52 → 6,5 días
    2025: [(7, "Oficina de Tecnologías de la Información", "Credenciales de un proveedor filtradas en un repositorio público"), (6, "Oficina de Matrícula", "Exportación de notas enviada a un grupo de WhatsApp"), (5, "Oficina de Admisión", "Intento de acceso no autorizado al sistema de postulantes"),
           (5, "Bienestar Universitario", "Historia clínica consultada sin motivo registrado"), (4, "Oficina de Recursos Humanos", "Correo con boletas de pago al destinatario equivocado"), (4, "Biblioteca Central", "Equipo público con sesión abierta del sistema bibliotecario"),
           (3, "Secretaría General", "Documento escaneado con datos de terceros adjunto por error"), (2, "Oficina de Contabilidad", "USB sin cifrar encontrado en la oficina")],  # suma 36 → 4,5 días
}
assert sum(r for v in INC.values() for r, _, _ in v) == 156 and sum(len(v) for v in INC.values()) == 24  # 156 / 24 = 6,5
inc = []
for year, items in INC.items():
    for k, (res, area, title) in enumerate(items):
        det = rand_day(year, 1, 11)
        inc.append({**base(det), "incident_code": f"INC-{year}-{k + 1:03d}", "involves_personal_data": True, "incident_date": det - timedelta(days=1), "detection_date": det, "incident_type": "CF", "status": "C",
                    "severity": random.choice(["M", "M", "A"]), "impact": "M", "title": title, "description": title, "reported_by": "Oficial de Protección de Datos", "assigned_to": area, "affected_treatment": area,
                    "affected_data_types": ["identificación"], "num_affected_subjects": random.randint(3, 600), "security_measures_adopted": [], "affected_cid": ["C"], "resolved_date": det + timedelta(days=res), "created_by_id": 1})
ins("core_incident", inc)

# ─────────────────────────── 5. Capacitaciones dictadas 2023–2025 (catálogo, sin asignaciones) ───────────────────────────
OUT.append("DELETE FROM demo.core_training WHERE training_code ~ '^CAP-202[345]-';")
CURSOS = [
    (2023, "Protección de datos personales (Ley N.° 29733)", "Oficina de Protección de Datos", 3), (2023, "Política de privacidad v2: qué cambió", "Oficina de Protección de Datos", 6), (2023, "Atención de derechos ARCO", "Secretaría General", 8),
    (2024, "Protección de datos personales (Ley N.° 29733)", "Oficina de Protección de Datos", 3), (2024, "Gestión de incidentes de datos personales", "Oficina de Tecnologías de la Información", 5), (2024, "Privacidad para docentes", "Oficina de Recursos Humanos", 9),
    (2025, "Protección de datos personales (Ley N.° 29733)", "Oficina de Protección de Datos", 3), (2025, "Consentimiento y uso de imagen", "Secretaría General", 6), (2025, "Phishing y seguridad del correo", "Oficina de Tecnologías de la Información", 10),
]
tr = []
for k, (year, title, presenter, m) in enumerate(CURSOS):
    s = date(year, m, 1)
    tr.append({"id": 100 + k + 1, **base(s), "training_code": f"CAP-{year}-{k % 3 + 1:02d}", "area": "Toda la universidad", "title": title, "description": f"Curso obligatorio {year}", "presenter": presenter, "min_score": 70,
               "start_date": s, "end_date": s + timedelta(days=60), "status": "P", "created_by_id": 1, "duration": "2 h"})
ins("core_training", tr)

# ─────────────────────────── 6. Versiones de los documentos (core_documentversion) ───────────────────────────
OUT.append("DELETE FROM demo.core_documentversion;")
HIST_DOC = {  # id del documento: [(versión, fecha, resumen)]
    1: [(1.0, date(2020, 3, 2), "Primera versión de la política de seguridad"), (2.0, date(2023, 6, 15), "Recertificación 2023"), (3.0, date(2026, 3, 20), "Alineación con ISO/IEC 27001:2022 y 27701:2025")],
    2: [(1.0, date(2020, 3, 2), "Primera política de privacidad de la UNSA"), (2.0, date(2023, 5, 22), "Recertificación 2023: plataforma virtual y Bienestar"), (3.0, date(2026, 4, 10), "Transición a ISO/IEC 27701:2025")],
    3: [(1.0, date(2020, 8, 3), "Procedimiento inicial"), (2.0, date(2023, 5, 10), "Plazos de 20 y 10 días hábiles con alertas"), (2.1, date(2025, 2, 3), "Plantillas de respuesta por tipo de derecho")],
    4: [(1.0, date(2021, 1, 11), "Procedimiento inicial"), (2.0, date(2024, 7, 15), "Análisis de causa raíz obligatorio"), (2.1, date(2025, 11, 20), "Notificación a la ANPD")],
    5: [(1.0, date(2021, 1, 11), "Procedimiento inicial"), (2.0, date(2024, 2, 5), "Revisión de efectividad de cada medida")],
    6: [(1.0, date(2020, 6, 1), "Metodología inicial"), (2.0, date(2023, 11, 6), "Vinculación de riesgos con controles del Anexo A")],
    7: [(1.0, date(2020, 6, 1), "Primera declaración de aplicabilidad"), (2.0, date(2024, 1, 22), "Controles justificados por riesgo"), (3.0, date(2026, 5, 4), "Anexo A de ISO/IEC 27701:2025")],
    8: [(1.0, date(2023, 2, 1), "Plan 2023"), (2.0, date(2024, 2, 1), "Plan 2024"), (3.0, date(2025, 2, 3), "Plan 2025 con docentes")],
    9: [(1.0, date(2020, 3, 2), "Procedimiento inicial"), (1.1, date(2023, 9, 25), "Repositorio único del PIMS")],
    10: [(1.0, date(2021, 4, 5), "Registro inicial"), (2.0, date(2023, 6, 30), "Incluye Bienestar Universitario"), (2.1, date(2025, 8, 18), "Actualización anual")],
}
ver, vid = [], 1
for doc, vs in HIST_DOC.items():
    for v, d, summary in vs:
        ver.append({"id": vid, **base(d), "version": v, "file": f"documentos/PIMS-DOC-{doc:03d}_v{v:.1f}.pdf", "change_summary": summary, "created_by_id": 1, "document_id": doc})
        vid += 1
ins("core_documentversion", ver)
for doc, vs in HIST_DOC.items():
    OUT.append(f"UPDATE demo.core_document SET current_version = {vs[-1][0]} WHERE id = {doc};")

# ─────────────────────────── 7. Bitácora de accesos anterior (fuera de la ventana de 30 días) ───────────────────────────
OUT.append("DELETE FROM demo.core_securitylog WHERE created_at < '2026-01-01';")
logs = []
for m in months[:36]:  # 2023 a 2025
    for u in random.sample(range(2, 52), random.randint(28, 40)):
        logs.append({"username": f"u{u:03d}", "action": "LOGIN", "module": "auth", "object_type": None, "object_id": None, "detail": {}, "ip_address": f"10.20.{u % 250}.{random.randint(2, 250)}", "created_at": ts(m + timedelta(days=random.randint(0, 27)), random.randint(7, 18)), "user_id": u})
    for _ in range(random.randint(1, 6)):
        logs.append({"username": "desconocido", "action": "LOGIN_FAILED", "module": "auth", "object_type": None, "object_id": None, "detail": {"motivo": "contraseña incorrecta"}, "ip_address": f"181.65.{random.randint(1, 250)}.{random.randint(2, 250)}", "created_at": ts(m + timedelta(days=random.randint(0, 27)), random.randint(0, 23)), "user_id": None})
ins("core_securitylog", logs)

# ─────────────────────────── 8. Medidas correctivas cerradas de 2024 y 2025 (esquema app) ───────────────────────────
MC = [
    ("MC-2024-001", "consent_active_rate", "Consentimientos sin versión del aviso", "Formulario de matrícula", "No se registraba la versión del aviso de privacidad.", "Agregar la versión del aviso al formulario de matrícula.", "Oficina de Tecnologías de la Información", "31/03/2024", "cerrada", "15/01/2024", "Efectiva: 100 % de los consentimientos nuevos registra la versión."),
    ("MC-2024-002", "data_asset_evaluation_coverage", "EIPD pendientes en activos con datos personales", "Inventario de activos", "Activos nuevos sin evaluación de impacto.", "Completar las EIPD y exigirla al registrar un activo.", "Oficial de Protección de Datos", "31/08/2024", "cerrada", "02/05/2024", "Efectiva: la cobertura de EIPD subió de 55 % a 68 %."),
    ("MC-2024-003", "arcop_avg_days", "Respuestas ARCO lentas", "Módulo Derechos ARCO", "Sin alertas de plazo.", "Alertas a los 10 y 15 días de recibida la solicitud.", "Secretaría General", "30/06/2024", "cerrada", "08/04/2024", "Efectiva: el promedio bajó de 13,8 a 10,2 días."),
    ("MC-2024-004", "training_completion_rate", "Baja capacitación en Admisión", "Oficina de Admisión", "El personal eventual no recibía inducción.", "Inducción obligatoria para personal eventual.", "Oficina de Recursos Humanos", "30/09/2024", "cerrada", "10/06/2024", "Efectiva: Admisión pasó de 48 % a 86 % de capacitación."),
    ("MC-2024-005", "security_active_users_30d", "Cuentas del PIMS sin uso", "Bitácora del PIMS", "Cuentas de personal que ya no trabaja en la oficina.", "Desactivar cuentas sin acceso en 90 días.", "Oficina de Tecnologías de la Información", "31/10/2024", "rechazada", "01/09/2024", None),
    ("MC-2025-001", "documents_current", "Documentos sin revisión anual", "Repositorio documental", "No había un calendario de revisión.", "Calendario anual de revisión con responsable por documento.", "Oficial de Protección de Datos", "31/03/2025", "cerrada", "06/01/2025", "Efectiva: documentos vigentes subió de 93 % a 95 %."),
    ("MC-2025-002", "incident_avg_resolution_days", "Incidentes sin análisis de causa raíz", "Registro de incidentes", "Se cerraban sin identificar la causa.", "Formato obligatorio de causa raíz antes del cierre.", "Oficina de Tecnologías de la Información", "30/04/2025", "cerrada", "03/02/2025", "Efectiva: la resolución promedio bajó de 6,5 a 4,8 días."),
    ("MC-2025-003", "consent_active_rate", "Uso de imagen de estudiantes sin consentimiento", "Portal institucional", "Comunicaciones publicaba fotos sin verificar consentimiento.", "Retirar las fotos y pedir consentimiento de uso de imagen.", "Oficina de Matrícula", "30/06/2025", "cerrada", "05/05/2025", "Efectiva: no hubo nuevos reclamos por uso de imagen."),
    ("MC-2025-004", "soa_orphan_controls", "Controles sin riesgo que los justifique", "Declaración de aplicabilidad", "Controles heredados de la versión 2013.", "Revisar la declaración de aplicabilidad y retirar controles sin riesgo.", "Responsable de Seguridad de la Información", "31/08/2025", "cerrada", "02/06/2025", "Parcial: los controles huérfanos bajaron de 8 a 4."),
    ("MC-2025-005", "compliance_global", "Plan de transición a ISO/IEC 27701:2025", "Revisión por la dirección", "La norma 2025 agrega requisitos nuevos.", "Plan de transición con responsables y fechas.", "Oficial de Protección de Datos", "28/02/2026", "cerrada", "20/10/2025", "Efectiva: el plan se aprobó y está en ejecución."),
]
def fechas(due, st):
    """Implementada unos días antes del plazo; efectividad revisada unos 45 días después."""
    if st != "cerrada":
        return {}
    d = datetime.strptime(due, "%d/%m/%Y").date() - timedelta(days=random.randint(5, 20))
    return {"implemented": d.strftime("%d/%m/%Y"), "reviewed": (d + timedelta(days=random.randint(35, 60))).strftime("%d/%m/%Y")}


OUT.append("DELETE FROM app.medida_correctiva WHERE id ~ '^MC-202[45]-';")
ins("medida_correctiva", [{"id": i, "kpi_key": k, "estado": st, "datos": {"title": t, "desc": t, "where": w, "cause": c, "action": a, "owner": o, "due": due, "created": cr, **({"effectiveness": e} if e else {}), **(fechas(due, st))},
                           "decidido_por": "Oficial de Protección de Datos", "decidido_en": Raw(f"to_timestamp('{cr}', 'DD/MM/YYYY') + interval '2 days'"), "creado_en": Raw(f"to_timestamp('{cr}', 'DD/MM/YYYY')")}
                          for i, k, t, w, c, a, o, due, st, cr, e in MC], schema="app")

for t in ["core_audit", "core_auditfinding", "core_auditactionplan", "core_arcorequest", "core_incident", "core_training", "core_documentversion", "core_securitylog", "core_dashboardsnapshot"]:
    OUT.append(f"SELECT setval(pg_get_serial_sequence('demo.{t}', 'id'), (SELECT coalesce(max(id), 1) FROM demo.{t}));")

Path(__file__).with_suffix(".sql").write_text("-- Generado por seed_historia.py: historia SINTÉTICA 2023–2026 del PIMS de la UNSA (no real)\nBEGIN;\n" + "\n\n".join(OUT) + "\nCOMMIT;\n", encoding="utf8")
print("ok", len(OUT), "sentencias")
