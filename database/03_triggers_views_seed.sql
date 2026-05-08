-- ============================================================
--  SISTEMA WEB GIMNASIO — SQL SERVER
--  Archivo: 03_triggers.sql
--  Descripción: Triggers de auditoría automática
-- ============================================================

USE GimnasioDB;
GO

-- Trigger: Auditar cambios en Clientes
CREATE OR ALTER TRIGGER trg_Clientes_Audit
ON Clientes
AFTER UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO Logs_Auditoria (tabla_afectada, accion, id_registro, datos_anteriores)
        SELECT 'Clientes',
               CASE WHEN EXISTS (SELECT 1 FROM inserted) THEN 'UPDATE' ELSE 'DELETE' END,
               d.id_cliente,
               (SELECT d.nombres, d.apellidos, d.email, d.activo FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)
        FROM deleted d;
    END
END;
GO

-- Trigger: Auditar cambios en Membresias
CREATE OR ALTER TRIGGER trg_Membresias_Audit
ON Membresias
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO Logs_Auditoria (tabla_afectada, accion, id_registro, datos_anteriores, datos_nuevos)
    SELECT 'Membresias', 'UPDATE', d.id_membresia,
           (SELECT d.estado, d.fecha_fin FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
           (SELECT i.estado, i.fecha_fin FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)
    FROM deleted d
    INNER JOIN inserted i ON d.id_membresia = i.id_membresia
    WHERE d.estado <> i.estado;
END;
GO

-- Trigger: Auditar pagos
CREATE OR ALTER TRIGGER trg_Pagos_Audit
ON Pagos
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO Logs_Auditoria (tabla_afectada, accion, id_registro, datos_anteriores, datos_nuevos)
    SELECT 'Pagos', 'UPDATE', d.id_pago,
           (SELECT d.estado_pago, d.monto FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
           (SELECT i.estado_pago, i.fecha_confirmacion FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)
    FROM deleted d
    INNER JOIN inserted i ON d.id_pago = i.id_pago;
END;
GO

PRINT 'Triggers creados correctamente.';
GO

-- ============================================================
--  Archivo: 04_views.sql
--  Descripción: Vistas para reportes y consultas frecuentes
-- ============================================================

-- Vista: Clientes con membresía activa
CREATE OR ALTER VIEW vw_ClientesMembresiaActiva AS
SELECT
    c.id_cliente,
    c.nombres + ' ' + c.apellidos AS nombre_completo,
    c.email,
    c.telefono,
    m.id_membresia,
    p.nombre AS plan,
    p.precio_mensual,
    m.fecha_inicio,
    m.fecha_fin,
    DATEDIFF(DAY, CAST(GETDATE() AS DATE), m.fecha_fin) AS dias_restantes,
    m.estado AS estado_membresia
FROM Clientes c
INNER JOIN Membresias m ON c.id_cliente = m.id_cliente
INNER JOIN Planes p ON m.id_plan = p.id_plan
WHERE m.estado = 'ACTIVA'
  AND m.fecha_fin >= CAST(GETDATE() AS DATE)
  AND c.activo = 1;
GO

-- Vista: Ingresos por mes
CREATE OR ALTER VIEW vw_IngresosMensuales AS
SELECT
    YEAR(fecha_confirmacion)  AS anio,
    MONTH(fecha_confirmacion) AS mes,
    metodo_pago,
    COUNT(*)                  AS num_pagos,
    SUM(monto)                AS total_ingresos
FROM Pagos
WHERE estado_pago = 'APROBADO'
  AND fecha_confirmacion IS NOT NULL
GROUP BY YEAR(fecha_confirmacion), MONTH(fecha_confirmacion), metodo_pago;
GO

-- Vista: Clases con entrenador y cupos disponibles
CREATE OR ALTER VIEW vw_ClasesDisponibles AS
SELECT
    cl.id_clase,
    cl.nombre,
    cl.tipo,
    cl.nivel,
    cl.dia_semana,
    cl.hora_inicio,
    cl.duracion_min,
    cl.cupo_maximo,
    cl.salon,
    cl.color,
    e.nombres + ' ' + e.apellidos AS entrenador,
    e.foto_url AS foto_entrenador
FROM Clases cl
LEFT JOIN Entrenadores e ON cl.id_entrenador = e.id_entrenador
WHERE cl.activa = 1;
GO

PRINT 'Vistas creadas correctamente.';
GO

-- ============================================================
--  Archivo: 05_seed.sql
--  Descripción: Datos de prueba / iniciales
-- ============================================================

-- Roles
INSERT INTO Roles (nombre, descripcion) VALUES
('cliente',     'Usuario estándar del gimnasio'),
('entrenador',  'Entrenador personal'),
('admin',       'Administrador del sistema'),
('superadmin',  'Super Administrador con acceso total');
GO

-- Planes
INSERT INTO Planes (nombre, descripcion, precio_mensual, precio_anual, duracion_dias,
                    max_clases_mes, acceso_clases, acceso_sauna, entrenador_personal,
                    color_badge, destacado, orden_display)
VALUES
('Básico',    'Acceso ilimitado a equipos y zona cardiovascular. Ideal para comenzar tu viaje fitness.',
 79900, 839000, 30,  8, 1, 0, 0, '#aaaaaa', 0, 1),
('Pro',       'Todo lo del plan Básico + clases grupales ilimitadas y acceso al sauna.',
 129900, 1299000, 30, NULL, 1, 1, 0, '#e8ff00', 1, 2),
('Élite',     'Experiencia premium completa: entrenador personal, nutrición y acceso total 24/7.',
 219900, 2199000, 30, NULL, 1, 1, 1, '#ff4d00', 0, 3);
GO

-- Entrenadores
INSERT INTO Entrenadores (nombres, apellidos, especialidad, bio, certificaciones, calificacion, años_experiencia, activo, orden_display)
VALUES
('Carlos',    'Mendoza',   'CrossFit & Funcional',
 'Apasionado del fitness funcional con más de 8 años transformando vidas. Especialista en pérdida de peso y rendimiento atlético.',
 'CrossFit Level 2, Certified Strength Coach', 4.9, 8, 1, 1),

('Andrea',    'Torres',    'Yoga & Pilates',
 'Instructora certificada de Yoga con formación en Bali. Su enfoque holístico combina mente, cuerpo y espíritu para transformaciones duraderas.',
 'RYT 500 Yoga Alliance, Pilates Mat & Reformer', 5.0, 6, 1, 2),

('Miguel',    'Herrera',   'Musculación & Hipertrofia',
 'Campeón nacional de fisicoculturismo. Experto en diseño de programas de hipertrofia y nutrición deportiva.',
 'ISSA Personal Trainer, Sports Nutrition', 4.8, 10, 1, 3),

('Valentina', 'Ruiz',      'Zumba & Aeróbicos',
 'Energía pura en cada clase. Especialista en fitness cardiovascular y bienestar emocional a través del movimiento.',
 'Zumba Instructor, ACE Group Fitness', 4.9, 5, 1, 4);
GO

-- Clases (horario semanal)
DECLARE @carlos INT   = (SELECT id_entrenador FROM Entrenadores WHERE nombres = 'Carlos');
DECLARE @andrea INT   = (SELECT id_entrenador FROM Entrenadores WHERE nombres = 'Andrea');
DECLARE @miguel INT   = (SELECT id_entrenador FROM Entrenadores WHERE nombres = 'Miguel');
DECLARE @valentina INT = (SELECT id_entrenador FROM Entrenadores WHERE nombres = 'Valentina');

INSERT INTO Clases (id_entrenador, nombre, tipo, nivel, dia_semana, hora_inicio, duracion_min, cupo_maximo, salon, color)
VALUES
(@carlos,    'CrossFit Matutino',    'CrossFit',    'Intermedio',    1, '06:00', 60, 15, 'Salón A', '#e8ff00'),
(@andrea,    'Yoga Relajante',       'Yoga',        'Principiante',  1, '08:00', 60, 20, 'Salón B', '#88ccff'),
(@miguel,    'Power Lifting',        'Pesas',       'Avanzado',      1, '10:00', 75, 12, 'Sala Pesas', '#ff4d00'),
(@valentina, 'Zumba Fitness',        'Zumba',       'Principiante',  1, '18:00', 55, 25, 'Salón A', '#ff88cc'),
(@carlos,    'HIIT Express',         'HIIT',        'Intermedio',    2, '07:00', 45, 18, 'Salón A', '#e8ff00'),
(@andrea,    'Pilates Core',         'Pilates',     'Intermedio',    2, '09:00', 60, 15, 'Salón B', '#88ffcc'),
(@valentina, 'Aeróbicos Clásicos',   'Aeróbicos',   'Principiante',  2, '17:00', 50, 22, 'Salón A', '#ffcc00'),
(@carlos,    'CrossFit Competitivo', 'CrossFit',    'Avanzado',      3, '06:00', 90, 10, 'Salón A', '#e8ff00'),
(@andrea,    'Yoga Flow',            'Yoga',        'Intermedio',    3, '08:00', 75, 18, 'Salón B', '#88ccff'),
(@miguel,    'Functional Training',  'Funcional',   'Intermedio',    3, '11:00', 60, 16, 'Salón A', '#ff8800'),
(@valentina, 'Zumba Tonificación',   'Zumba',       'Intermedio',    4, '18:30', 55, 24, 'Salón A', '#ff88cc'),
(@carlos,    'CrossFit Matutino',    'CrossFit',    'Intermedio',    4, '06:00', 60, 15, 'Salón A', '#e8ff00'),
(@andrea,    'Meditación & Yoga',    'Yoga',        'Principiante',  5, '07:00', 45, 20, 'Salón B', '#aaaaff'),
(@miguel,    'Body Pump',            'Pesas',       'Intermedio',    5, '09:00', 60, 18, 'Sala Pesas','#ff4d00'),
(@valentina, 'Cardio Dance',         'Aeróbicos',   'Principiante',  5, '17:00', 60, 22, 'Salón A', '#ffcc88'),
(@carlos,    'HIIT Weekend',         'HIIT',        'Avanzado',      6, '08:00', 60, 20, 'Salón A', '#e8ff00'),
(@andrea,    'Yoga Sunrise',         'Yoga',        'Principiante',  6, '07:00', 60, 25, 'Azotea',   '#ffeeaa'),
(@miguel,    'Strong Man Challenge', 'Funcional',   'Avanzado',      6, '10:00', 90, 10, 'Sala Pesas','#ff4d00');
GO

-- Configuración inicial
INSERT INTO Configuracion (clave, valor, tipo, descripcion) VALUES
('gimnasio_nombre',     'FitPro Gym',                    'string', 'Nombre del gimnasio'),
('gimnasio_telefono',   '+57 310 000 0000',              'string', 'Teléfono de contacto'),
('gimnasio_email',      'info@fitprogym.co',             'string', 'Email de contacto'),
('gimnasio_direccion',  'Calle 100 #15-30, Bogotá',      'string', 'Dirección física'),
('wompi_public_key',    'pub_test_XXXXXXXXXX',           'string', 'Llave pública Wompi'),
('smtp_host',           'smtp.gmail.com',                'string', 'Host SMTP'),
('smtp_port',           '587',                           'number', 'Puerto SMTP'),
('dias_aviso_vencimiento', '7',                          'number', 'Días antes para avisar vencimiento');
GO

-- Admin de prueba (contraseña: Admin2024!)
-- Hash generado con bcrypt rounds=12
INSERT INTO Clientes (id_rol, nombres, apellidos, email, telefono, documento,
                       tipo_documento, contrasena_hash, activo, email_verificado)
VALUES (
    (SELECT id_rol FROM Roles WHERE nombre = 'admin'),
    'Admin', 'Sistema', 'admin@fitprogym.co', '+57 300 000 0001', '999999999',
    'CC',
    '$2b$12$placeholderHashForAdminUser.ReplaceWithRealBcryptHash',
    1, 1
);
GO

PRINT 'Datos semilla insertados correctamente.';
GO
