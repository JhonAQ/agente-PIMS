#!/usr/bin/env python3
"""Datos sintéticos de la UNSA para el PIMS (esquema demo de Gestitel).

Genera db/seed_unsa.sql. Todos los nombres, documentos y correos son FICTICIOS.
Las cantidades están calibradas para que los 20 indicadores de diciembre 2026 den los
valores de la demostración (cumplimiento global 63,4 %, consentimientos 71,8 %, etc.).
Las fechas se expresan relativas a now(), así los indicadores no cambian según el día.

Uso: python3 db/seed_unsa.py && psql "$PIMS_ADMIN_URL" -f db/seed_unsa.sql
"""
import json
import random
from pathlib import Path

random.seed(2026)
OUT = []


def q(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, Raw):
        return v.s
    if isinstance(v, (dict, list)):
        return "'" + json.dumps(v, ensure_ascii=False).replace("'", "''") + "'::jsonb"
    return "'" + str(v).replace("'", "''") + "'"


class Raw:
    def __init__(self, s):
        self.s = s


def ago(days, hours=0):
    return Raw(f"now() - interval '{days} days {hours} hours'")


def dago(days):
    return Raw(f"current_date - {days}")


def ins(table, rows):
    if not rows:
        return
    cols = list(rows[0].keys())
    for k in range(0, len(rows), 300):
        chunk = rows[k : k + 300]
        vals = ",\n".join("(" + ",".join(q(r[c]) for c in cols) + ")" for r in chunk)
        OUT.append(f"INSERT INTO demo.{table} ({', '.join(cols)}) VALUES\n{vals};")


NOW = ago(0)
BASE = {"created_at": NOW, "updated_at": NOW, "is_deleted": False}
NOMBRES = ["Ana", "Luis", "María", "Jorge", "Rosa", "Carlos", "Lucía", "Miguel", "Elena", "José", "Patricia", "Raúl", "Silvia", "Diego", "Carmen", "Víctor", "Gabriela", "Fernando", "Teresa", "Óscar", "Claudia", "Andrés", "Verónica", "Hugo", "Roxana"]
APELLIDOS = ["Quispe", "Mamani", "Huamán", "Flores", "Condori", "Chávez", "Rodríguez", "Vargas", "Delgado", "Zúñiga", "Paredes", "Salas", "Medina", "Valdivia", "Cáceres", "Linares", "Begazo", "Núñez", "Torres", "Pinto"]
fake_name = lambda: f"{random.choice(NOMBRES)} {random.choice(APELLIDOS)} {random.choice(APELLIDOS)}"

# ───────────── Usuarios del PIMS por área (50 + administrador) ─────────────
AREAS = [
    ("Oficina de Matrícula", 8),
    ("Oficina de Admisión", 6),
    ("Oficina de Tecnologías de la Información", 8),
    ("Secretaría General", 5),
    ("Oficina de Recursos Humanos", 6),
    ("Bienestar Universitario", 5),
    ("Biblioteca Central", 4),
    ("Oficina de Contabilidad", 4),
    ("Oficina de Protección de Datos", 4),
]
users, profiles = [], []
users.append({"id": 1, "password": "!", "last_login": ago(1), "is_superuser": True, "username": "admin", "first_name": "Administrador", "last_name": "PIMS", "email": "admin@pims.example", "is_staff": True, "is_active": True, "date_joined": ago(400)})
uid = 2
user_area = {}
for area, n in AREAS:
    for _ in range(n):
        nm = random.choice(NOMBRES)
        ap = random.choice(APELLIDOS)
        users.append({"id": uid, "password": "!", "last_login": None, "is_superuser": False, "username": f"u{uid:03d}", "first_name": nm, "last_name": ap, "email": f"u{uid:03d}@unsa.example", "is_staff": False, "is_active": True, "date_joined": ago(random.randint(200, 900))})
        profiles.append({"id": uid, "area": area, "position": "Personal administrativo", "user_id": uid, "is_platform_admin": False, "must_change_password": False})
        user_area[uid] = area
        uid += 1
ins("auth_user", users)
ins("core_userprofile", profiles)
STAFF = [u["id"] for u in users if not u["is_superuser"]]  # 50

# ───────────── Capacitación: 64 % completada, 9 personas sin ninguna, nota promedio 82 ─────────────
trainings = [
    {"id": 1, **BASE, "training_code": "CAP-2026-01", "area": "Toda la universidad", "title": "Protección de datos personales (Ley N.° 29733)", "description": "Curso obligatorio", "presenter": "Oficina de Protección de Datos", "min_score": 70, "start_date": dago(300), "end_date": dago(-30), "status": "P", "created_by_id": 1, "duration": "2 h"},
    {"id": 2, **BASE, "training_code": "CAP-2026-02", "area": "Toda la universidad", "title": "Consentimiento y derechos ARCO", "description": "Curso obligatorio", "presenter": "Secretaría General", "min_score": 70, "start_date": dago(200), "end_date": dago(-30), "status": "P", "created_by_id": 1, "duration": "2 h"},
]
ins("core_training", trainings)
by_area = {}
for u in STAFF:
    by_area.setdefault(user_area[u], []).append(u)
# 9 sin ninguna aprobada: concentradas en Matrícula, Admisión y OTI
zero = by_area["Oficina de Matrícula"][:4] + by_area["Oficina de Admisión"][:3] + by_area["Oficina de Tecnologías de la Información"][:2]
rest = [u for u in STAFF if u not in zero]
# 64 aprobadas en 82 asignaciones restantes: 23 personas con 2 y 18 con 1.
# Las de una sola aprobada se ubican primero en Matrícula, Admisión y OTI
low_first = sorted(rest, key=lambda u: 0 if user_area[u] in ("Oficina de Matrícula", "Oficina de Admisión", "Oficina de Tecnologías de la Información") else 1)
one = set(low_first[:18])
assign, attempts = [], []
aid = 1
scores = []
for u in STAFF:
    for t in (1, 2):
        if u in zero:
            passed = False
        elif u in one:
            passed = t == 1
        else:
            passed = True
        assign.append({"id": aid, "is_mandatory": True, "video_watched": passed, "attempts_count": 1 if passed or random.random() < 0.5 else 0, "best_score": None, "passed": passed, "completed_at": ago(random.randint(20, 200)) if passed else None, "assigned_at": ago(260), "training_id": t, "user_id": u})
        if assign[-1]["attempts_count"]:
            scores.append((aid, passed))
        aid += 1
# Notas: aprobadas entre 72 y 98, desaprobadas entre 50 y 66; se ajusta para que el promedio sea 82
vals = [random.randint(76, 98) if p else random.randint(55, 66) for _, p in scores]
target_total = 82 * len(vals)
i = 0
while sum(vals) != target_total:
    idx = i % len(vals)
    if sum(vals) < target_total and vals[idx] < (99 if scores[idx][1] else 68):
        vals[idx] += 1
    elif sum(vals) > target_total and vals[idx] > (71 if scores[idx][1] else 50):
        vals[idx] -= 1
    i += 1
for (a, p), s in zip(scores, vals):
    attempts.append({"answers": {}, "score": s, "passed": p, "taken_at": ago(random.randint(15, 200)), "assignment_id": a})
    assign[a - 1]["best_score"] = s
ins("core_trainingassignment", assign)
ins("core_trainingexamattempt", attempts)

# ───────────── Consentimientos: 412, 296 vigentes (71,8 %); 71 % de los no vigentes son de matrícula ─────────────
PURPOSES = [
    ("Matrícula", "Gestión académica y matrícula de estudiantes en el sistema académico", 0.45),
    ("Admisión", "Inscripción y evaluación de postulantes", 0.15),
    ("Bienestar", "Servicios de salud y asistencia social", 0.15),
    ("Biblioteca", "Préstamo de material bibliográfico", 0.10),
    ("Comunicaciones", "Envío de información institucional y uso de imagen", 0.15),
]
consents = []
not_active = [("Matrícula", "EXP")] * 70 + [("Matrícula", "REV")] * 12 + [("Admisión", "EXP")] * 12 + [("Comunicaciones", "REV")] * 14 + [("Bienestar", "EXP")] * 8
assert len(not_active) == 116
active_cats = []
for cat, _, w in PURPOSES:
    active_cats += [cat] * round(296 * w)
while len(active_cats) < 296:
    active_cats.append("Matrícula")
active_cats = active_cats[:296]
pmap = {c: p for c, p, _ in PURPOSES}
n = 1
for cat, kind in [(c, "ACT") for c in active_cats] + not_active:
    granted = random.randint(60, 900)
    row = {**BASE, "consent_code": f"CON-2026-{n:04d}", "data_subject_id": f"T-{100000 + n}", "data_subject_name": fake_name(), "email": None, "phone": None,
           "purpose": pmap[cat], "purpose_category": cat, "legal_basis": "Consentimiento (Ley 29733, art. 13)", "privacy_notice_version": "v2.1", "capture_method": "W",
           "granted_at": ago(granted), "expires_at": ago(-random.randint(30, 600)), "evidence_type": "E", "evidence_hash": f"sha256:{random.getrandbits(128):032x}",
           "status": "A", "revoked_at": None, "revoked_reason": None, "created_by_id": 1}
    if kind == "EXP":
        row["expires_at"] = ago(random.randint(5, 150))
        row["status"] = "E"
    elif kind == "REV":
        row["status"] = "R"
        row["revoked_at"] = ago(random.randint(5, 150))
        row["revoked_reason"] = "Solicitud del titular"
    consents.append(row)
    n += 1
ins("core_consent", consents)

# ───────────── ARCO: 25 respondidas en 6 meses, promedio 11,2 días, 24 a tiempo (96 %) ─────────────
days = [5, 6, 7, 7, 8, 8, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12, 12, 13, 13, 13, 14, 14, 15, 16, 24]
assert sum(days) == 280 and len(days) == 25
arco = []
RIGHTS = ["A", "R", "C", "O"]
for k, d in enumerate(days):
    rec = random.randint(d + 2, 175)
    arco.append({**BASE, "case_code": f"ARCO-2026-{k + 1:03d}", "channel": random.choice(["W", "M", "C"]), "applicant_first_names": random.choice(NOMBRES), "applicant_last_names": f"{random.choice(APELLIDOS)} {random.choice(APELLIDOS)}",
                 "applicant_doc_type": "DNI", "applicant_doc_number": f"7{random.randint(1000000, 9999999)}", "has_representative": False, "right_type": random.choice(RIGHTS), "treatment": random.choice(["Matrícula", "Admisión", "Bienestar"]),
                 "description": "Solicitud del titular", "responsible": "Secretaría General", "priority": "M", "status": "R", "reception_datetime": ago(rec), "sla_days": 20, "response_datetime": ago(rec - d), "response_notes": "Atendida", "created_by_id": 1})
for k in range(2):
    arco.append({**BASE, "case_code": f"ARCO-2026-{26 + k:03d}", "channel": "W", "applicant_first_names": random.choice(NOMBRES), "applicant_last_names": random.choice(APELLIDOS), "applicant_doc_type": "DNI", "applicant_doc_number": f"7{random.randint(1000000, 9999999)}",
                 "has_representative": False, "right_type": "A", "treatment": "Matrícula", "description": "Solicitud del titular", "responsible": "Secretaría General", "priority": "M", "status": "E", "reception_datetime": ago(4 + k * 3), "sla_days": 20, "response_datetime": None, "response_notes": None, "created_by_id": 1})
ins("core_arcorequest", arco)

# ───────────── Incidentes: 10 resueltos (promedio 6,5 días); 5 en el último trimestre, 4 en áreas poco capacitadas ─────────────
inc = []
spec = [  # (días desde detección, días de resolución, área, título)
    (160, 9, "Bienestar Universitario", "Correo con datos de salud enviado a destinatario equivocado"),
    (150, 8, "Biblioteca Central", "Lista de usuarios publicada sin anonimizar"),
    (140, 7, "Oficina de Contabilidad", "Pérdida de USB con planillas"),
    (125, 6, "Secretaría General", "Expediente ARCO archivado fuera del repositorio"),
    (110, 7, "Oficina de Recursos Humanos", "Acceso de exempleado a la intranet"),
    (80, 6, "Oficina de Matrícula", "Exportación masiva de datos de estudiantes sin autorización"),
    (65, 5, "Oficina de Admisión", "Resultados de postulantes con DNI visibles en la web"),
    (50, 6, "Oficina de Tecnologías de la Información", "Credenciales del sistema académico compartidas"),
    (35, 5, "Bienestar Universitario", "Formulario de salud sin cifrado"),
    (22, 6, "Oficina de Matrícula", "Fotos de estudiantes usadas sin consentimiento"),
]
assert sum(s[1] for s in spec) == 65
for k, (dd, res, area, title) in enumerate(spec + [(9, None, "Oficina de Admisión", "Correo de phishing dirigido a postulantes"), (3, None, "Oficina de Tecnologías de la Información", "Intento de acceso no autorizado a la base académica")]):
    inc.append({**BASE, "incident_code": f"INC-2026-{k + 1:03d}", "involves_personal_data": True, "incident_date": dago(dd + 1), "detection_date": dago(dd), "incident_type": "CF", "status": "C" if res else "A",
                "severity": random.choice(["M", "A"]), "impact": "M", "title": title, "description": title, "reported_by": "Oficial de Protección de Datos", "assigned_to": area, "affected_treatment": area,
                "affected_data_types": ["identificación"], "num_affected_subjects": random.randint(5, 400), "security_measures_adopted": [], "affected_cid": ["C"], "resolved_date": dago(dd - res) if res else None, "created_by_id": 1})
ins("core_incident", inc)

# ───────────── Procesos y activos: 50 activos, 30 con datos personales ─────────────
procs = [("PR-01", "Matrícula de estudiantes", "Oficina de Matrícula"), ("PR-02", "Admisión de postulantes", "Oficina de Admisión"), ("PR-03", "Gestión de personal", "Oficina de Recursos Humanos"),
         ("PR-04", "Atención de derechos ARCO", "Secretaría General"), ("PR-05", "Servicios de bienestar", "Bienestar Universitario"), ("PR-06", "Operación de TI", "Oficina de Tecnologías de la Información")]
ins("core_process", [{"id": k + 1, **BASE, "code": c, "name": nm, "type": "M" if k < 2 else "A", "area": a, "responsible": f"Jefe de {a}", "objective": nm, "status": "A", "created_by_id": 1} for k, (c, nm, a) in enumerate(procs)])
assets = []
data_names = ["Sistema académico de matrícula", "Base de datos de postulantes", "Expedientes de personal", "Registro de solicitudes ARCO", "Historias clínicas de bienestar", "Padrón de egresados", "Registro de becas", "Planillas de remuneraciones",
              "Fichas socioeconómicas", "Registro de biblioteca", "Correo institucional", "Repositorio de tesis", "Registro de consentimientos", "Directorio institucional", "Registro de visitas"]
other_names = ["Servidor de aplicaciones", "Firewall perimetral", "Switch núcleo", "Centro de datos", "Copias de respaldo", "Portal web institucional", "Red inalámbrica", "Servicio de correo", "Plataforma de videoconferencia", "Sistema contable"]
for k in range(50):
    is_data = k < 30
    nm = (data_names[k % 15] + (" (copia)" if k >= 15 else "")) if is_data else other_names[(k - 30) % 10] + (f" {(k - 30) // 10 + 1}" if k >= 40 else "")
    assets.append({"id": k + 1, **BASE, "code": f"ACT-{k + 1:03d}", "name": nm, "description": nm, "owner": procs[k % 6][2], "is_data_asset": is_data, "category": "3" if is_data else "2", "classification": "3" if is_data else "2",
                   "weight_confidentiality": 1, "weight_integrity": 1, "weight_availability": 1, "data_categories": ["identificación"] if is_data else [], "pii_controls": [], "legal_basis": "Consentimiento" if is_data else None,
                   "retention_period": "5 años" if is_data else None, "disposal_method": "Borrado seguro" if is_data else None, "third_party_transfer": False, "national_transfers": [], "cross_border_flow": False, "international_flows": [],
                   "created_by_id": 1, "process_id": k % 6 + 1, "cid_method": "M"})
ins("core_asset", assets)
# EIPD en 28 de los 30 activos de datos (93 %)
ins("core_personaldataimpactassessment", [{"id": k + 1, **BASE, "assessment_date": dago(random.randint(30, 300)), "responsible": "Oficial de Protección de Datos", "necessity_justification": "Necesario para el servicio",
                                           "proportionality_justification": "Datos mínimos", "data_subject_risks": "Divulgación no autorizada", "mitigation_measures": "Control de acceso y cifrado", "residual_risk_acceptable": True,
                                           "prior_consultation_required": False, "conclusion": "Aceptable", "next_review_date": dago(-200), "asset_id": k + 1, "created_by_id": 1} for k in range(28)])

# ───────────── Riesgos: 50 evaluaciones sobre 42 activos (84 %); 43 con tratamiento (86 %); reducción promedio 37 % ─────────────
reductions = [random.randint(20, 55) for _ in range(50)]
while sum(reductions) != 37 * 50:
    j = random.randrange(50)
    reductions[j] += 1 if sum(reductions) < 1850 and reductions[j] < 60 else (-1 if sum(reductions) > 1850 and reductions[j] > 15 else 0)
evals, lines, treat = [], [], []
asset_for_eval = list(range(1, 43)) + list(range(1, 9))  # 42 activos distintos
for k in range(50):
    sev_c = random.choice(["M", "H", "C"])
    chronic = k == 7
    evals.append({"id": k + 1, **BASE, "risk_code": f"R-{k + 1:03d}", "risk_owner": procs[k % 6][2], "threat": "Acceso no autorizado", "vulnerability": "Control de acceso insuficiente", "description": f"Riesgo sobre {assets[asset_for_eval[k] - 1]['name']}",
                  "controlled_probability": 3, "controlled_score": 12, "controlled_severity": sev_c, "residual_probability": 2, "residual_score": 6, "residual_severity": "H" if chronic else random.choice(["L", "M"]), "reduction": reductions[k],
                  "is_effective": "N" if chronic else "S", "verification_date": dago(random.randint(10, 300)), "verified_by": "Auditor interno", "status": "E", "created_by_id": 1, "controlled_impact": 4, "residual_impact": 3, "response_strategy": "M", "period_id": 1})
    lines.append({"id": k + 1, "asset_id": asset_for_eval[k], "evaluation_id": k + 1})
    if k < 43:
        treat.append({"id": k + 1, "plan_code": f"PT-{k + 1:03d}", "description": "Reforzar controles de acceso", "annex_a_control_id": None, "evaluation_id": k + 1})
ins("core_riskevaluation", evals)
ins("core_riskevaluationasset", lines)
ins("core_risktreatment", treat)

# ───────────── Declaración de aplicabilidad: 135 de 142 controles justificados por un riesgo (7 huérfanos) ─────────────
OUT.append("INSERT INTO demo.core_riskcontrol (id, control_type, description, security_measures, line_id) SELECT g, 'PR', 'Controles del Anexo A que mitigan el riesgo', '[]'::jsonb, g FROM generate_series(1, 50) g;")
OUT.append("""INSERT INTO demo.core_riskcontrol_annex_a_controls (riskcontrol_id, annexacontrol_id)
SELECT ((n - 1) % 50) + 1, id FROM (SELECT c.id, row_number() OVER (ORDER BY c.sort_order, c.id) n FROM demo.core_annexacontrol c) x WHERE n <= 135;""")

# Cumplimiento: requisitos promedio 60,0 y controles aplicables 66,8 → (60,0 + 66,8) / 2 = 63,4. 131 de 142 controles evaluados (92 %)
OUT.append("""WITH r AS (SELECT id, row_number() OVER (ORDER BY id) n FROM demo.core_gaprequirement)
UPDATE demo.core_gaprequirement g SET compliance = CASE WHEN r.n % 3 = 0 THEN 40 WHEN r.n % 3 = 1 THEN 70 ELSE 70 END, status = 'E', current_level = 3, target_level = 5, gap = 2 FROM r WHERE r.id = g.id;""")
OUT.append("""WITH a AS (SELECT id, row_number() OVER (ORDER BY id) n FROM demo.core_gapannexaassessment)
UPDATE demo.core_gapannexaassessment g SET compliance = CASE WHEN a.n % 5 = 0 THEN 34 ELSE 75 END, status = CASE WHEN a.n > 131 THEN 'P' ELSE 'E' END FROM a WHERE a.id = g.id;""")
# Ajuste fino para que los promedios den exactamente 60,0 y 66,8
OUT.append("""DO $$
DECLARE need numeric; n int;
BEGIN
  SELECT 60 * count(*) - sum(compliance), count(*) INTO need, n FROM demo.core_gaprequirement;
  UPDATE demo.core_gaprequirement SET compliance = compliance + need WHERE id = (SELECT min(id) FROM demo.core_gaprequirement);
  SELECT 66.8 * count(*) - sum(compliance), count(*) INTO need, n FROM demo.core_gapannexaassessment WHERE is_applicable;
  UPDATE demo.core_gapannexaassessment SET compliance = compliance + need WHERE id = (SELECT min(id) FROM demo.core_gapannexaassessment WHERE is_applicable);
END $$;""")

# ───────────── Documentos: 50, 39 vigentes (78 %) ─────────────
docnames = ["Política de seguridad de la información", "Política de protección de datos personales", "Procedimiento de atención ARCO", "Procedimiento de gestión de incidentes", "Procedimiento para medidas correctivas",
            "Metodología de evaluación de riesgos", "Declaración de aplicabilidad", "Plan de capacitación y concienciación", "Procedimiento de control de documentos", "Registro de actividades de tratamiento"]
docs = []
for k in range(50):
    current = k < 39
    docs.append({"id": k + 1, **BASE, "code": f"PIMS-DOC-{k + 1:03d}", "current_version": 1 + (k % 3) / 10, "name": docnames[k % 10] + ("" if k < 10 else f" · anexo {k // 10}"), "category": ["PO", "PR", "IN", "FO", "RE"][k % 5],
                 "status": "A", "responsible": "Oficial de Protección de Datos" if k % 2 else "Responsable de Seguridad de la Información", "created_by_id": 1, "approved_at": ago(random.randint(20, 330)) if current else ago(random.randint(380, 700)), "approved_by_id": 1})
ins("core_document", docs)

# ───────────── Auditoría interna: 6 acciones, 2 vencidas sin cerrar ─────────────
ins("core_audit", [{"id": 1, **BASE, "audit_code": "AUD-2026-01", "audit_type": "I", "name": "Auditoría interna del PIMS 2026", "scope": "PIMS UNSA", "objective": "Verificar conformidad con ISO/IEC 27701:2025", "start_date": dago(150), "end_date": dago(130), "lead_auditor": "Auditor líder", "status": "C", "progress": 100, "created_by_id": 1}])
ins("core_auditfinding", [{"id": k + 1, "classification": c, "description": d, "evidence": "Muestreo", "position": k + 1, "audit_id": 1} for k, (c, d) in enumerate([("N", "Consentimientos sin renovación"), ("N", "Documentos sin revisión anual"), ("O", "Capacitación incompleta"), ("M", "Mejorar registro de incidentes")])])
ins("core_auditactionplan", [{"id": k + 1, "action_plan": a, "responsible": r, "due_date": dago(dd), "status": s, "progress": p, "closed_at": dago(dd + 5) if s == "C" else None, "position": k + 1, "finding_id": f} for k, (a, r, dd, s, p, f) in enumerate([
    ("Campaña de renovación de consentimientos", "Oficina de Matrícula", 20, "A", 40, 1), ("Revisión anual de documentos", "Oficial de Protección de Datos", 10, "A", 60, 2), ("Calendario de capacitación", "Oficina de Recursos Humanos", -30, "A", 30, 3),
    ("Formato de registro de incidentes", "Oficina de Tecnologías de la Información", 60, "C", 100, 4), ("Matriz de responsables de documentos", "Oficial de Protección de Datos", 45, "C", 100, 2), ("Inducción de personal nuevo", "Oficina de Recursos Humanos", -45, "A", 10, 3)])])

# ───────────── Bitácora de seguridad: 43 de 50 usuarios activos en 30 días, 3 accesos fallidos ─────────────
logs = []
for u in STAFF[:43]:
    for _ in range(random.randint(1, 4)):
        logs.append({"username": f"u{u:03d}", "action": "LOGIN", "module": "auth", "object_type": None, "object_id": None, "detail": {}, "ip_address": f"10.20.{u % 250}.{random.randint(2, 250)}", "created_at": ago(random.randint(0, 28), random.randint(0, 23)), "user_id": u})
for u in STAFF[43:]:
    logs.append({"username": f"u{u:03d}", "action": "LOGIN", "module": "auth", "object_type": None, "object_id": None, "detail": {}, "ip_address": "10.20.1.9", "created_at": ago(random.randint(45, 120)), "user_id": u})
for d in (3, 11, 25):
    logs.append({"username": "desconocido", "action": "LOGIN_FAILED", "module": "auth", "object_type": None, "object_id": None, "detail": {"motivo": "contraseña incorrecta"}, "ip_address": "181.65.10.7", "created_at": ago(d), "user_id": None})
for d in (40, 52, 70, 90):
    logs.append({"username": "desconocido", "action": "LOGIN_FAILED", "module": "auth", "object_type": None, "object_id": None, "detail": {"motivo": "contraseña incorrecta"}, "ip_address": "181.65.10.7", "created_at": ago(d), "user_id": None})
ins("core_securitylog", logs)

# ───────────── Fotos mensuales de julio a noviembre (historial del dashboard) ─────────────
HIST = {
    "risk_evaluation_coverage": [91, 90, 89, 88, 86], "risk_treatment_coverage": [78, 80, 82, 83, 85], "risk_avg_reduction": [30, 32, 33, 35, 36], "risk_chronic": [3, 3, 2, 2, 1], "risk_needs_review": [2, 1, 1, 0, 0],
    "compliance_global": [66.1, 65.8, 65.0, 64.9, 64.2], "soa_coverage": [85, 87, 88, 90, 91], "soa_orphan_controls": [4, 4, 5, 6, 6], "audit_overdue_actions": [1, 2, 2, 3, 2], "documents_current": [88, 86, 85, 83, 81],
    "arcop_ontime_rate": [100, 100, 99, 98, 98], "arcop_avg_days": [8.4, 8.9, 9.6, 10.1, 10.7], "incident_avg_resolution_days": [7.9, 7.4, 7.1, 6.8, 6.6], "consent_active_rate": [88.0, 85.1, 81.9, 78.4, 74.6],
    "data_asset_evaluation_coverage": [80, 84, 87, 90, 92], "training_completion_rate": [78, 76, 74, 71, 69], "training_avg_score": [79, 80, 81, 82, 82], "staff_without_training": [4, 5, 5, 6, 7],
    "security_failed_logins_30d": [6, 4, 5, 3, 4], "security_active_users_30d": [72, 75, 79, 81, 84],
}
snaps = []
for i, m in enumerate(["2026-07-01", "2026-08-01", "2026-09-01", "2026-10-01", "2026-11-01"]):
    for k, v in HIST.items():
        snaps.append({"month": m, "kpi_key": k, "value": v[i], "has_data": True, "captured_at": Raw(f"'{m}'::date + interval '30 days 3 hours'")})
ins("core_dashboardsnapshot", snaps)

# Secuencias al día
for t in ["auth_user", "core_userprofile", "core_training", "core_trainingassignment", "core_trainingexamattempt", "core_consent", "core_arcorequest", "core_incident", "core_process", "core_asset", "core_personaldataimpactassessment",
          "core_riskevaluation", "core_riskevaluationasset", "core_risktreatment", "core_riskcontrol", "core_riskcontrol_annex_a_controls", "core_document", "core_audit", "core_auditfinding", "core_auditactionplan", "core_securitylog", "core_dashboardsnapshot"]:
    OUT.append(f"SELECT setval(pg_get_serial_sequence('demo.{t}', 'id'), (SELECT coalesce(max(id), 1) FROM demo.{t}));")

TRUNC = "\n".join(f"DELETE FROM demo.{t};" for t in ["core_dashboardsnapshot", "core_securitylog", "core_auditactionplan", "core_auditfinding", "core_audit", "core_document", "core_riskcontrol_annex_a_controls", "core_riskcontrol", "core_risktreatment",
                                                         "core_riskevaluationasset", "core_riskevaluation", "core_personaldataimpactassessment", "core_asset", "core_process", "core_incident", "core_arcorequest", "core_consent",
                                                         "core_trainingexamattempt", "core_trainingassignment", "core_training", "core_userprofile", "auth_user"])
Path(__file__).with_suffix(".sql").write_text("-- Generado por seed_unsa.py: datos SINTÉTICOS de la UNSA (no reales)\nBEGIN;\n" + TRUNC + "\n\n" + "\n\n".join(OUT) + "\nCOMMIT;\n", encoding="utf8")
print("ok", len(OUT), "sentencias")
