-- Deja la demostración en su estado inicial (antes de presentar).
-- Borra lo que el agente y el DPO hicieron en el esquema app y la foto del mes en curso.
-- Las medidas correctivas iniciales se vuelven a crear solas al abrir la aplicación.
BEGIN;
DELETE FROM app.medida_correctiva WHERE id LIKE 'MC-2026-%';  -- las de 2024 y 2025 son historia
DELETE FROM app.documento;
DELETE FROM app.bitacora;
DELETE FROM app.plantilla WHERE origen = 'subida';
DELETE FROM demo.core_dashboardsnapshot WHERE month >= date_trunc('month', now())::date;
COMMIT;
