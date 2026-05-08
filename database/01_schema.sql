-- ============================================================
--  SISTEMA WEB GIMNASIO — SQL SERVER
--  Archivo: 01_schema.sql
--  Descripción: Creación de base de datos y tablas (DDL)
-- ============================================================

USE master;
GO

-- Crear base de datos si no existe
IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = 'GimnasioDB')
BEGIN
    CREATE DATABASE GimnasioDB
    COLLATE Modern_Spanish_CI_AS;
END
GO

USE GimnasioDB;
GO

-- ============================================================
-- TABLA: Roles
-- ============================================================
IF OBJECT_ID('Roles', 'U') IS NULL
CREATE TABLE Roles (
    id_rol      INT IDENTITY(1,1) PRIMARY KEY,
    nombre      VARCHAR(30)  NOT NULL UNIQUE,  -- cliente, entrenador, admin, superadmin
    descripcion VARCHAR(120) NULL
);
GO

-- ============================================================
-- TABLA: Clientes (usuarios del sistema)
-- ============================================================
IF OBJECT_ID('Clientes', 'U') IS NULL
CREATE TABLE Clientes (
    id_cliente       INT IDENTITY(1,1) PRIMARY KEY,
    id_rol           INT          NOT NULL DEFAULT 1 REFERENCES Roles(id_rol),
    nombres          VARCHAR(80)  NOT NULL,
    apellidos        VARCHAR(80)  NOT NULL,
    email            VARCHAR(150) NOT NULL,
    telefono         VARCHAR(20)  NULL,
    documento        VARCHAR(20)  NULL,
    tipo_documento   VARCHAR(10)  NULL DEFAULT 'CC',  -- CC, CE, NIT, PAS
    contrasena_hash  VARCHAR(255) NOT NULL,
    foto_url         VARCHAR(255) NULL,
    fecha_nacimiento DATE         NULL,
    genero           CHAR(1)      NULL,              -- M, F, O
    fecha_registro   DATETIME     NOT NULL DEFAULT GETDATE(),
    ultimo_acceso    DATETIME     NULL,
    activo           BIT          NOT NULL DEFAULT 1,
    email_verificado BIT          NOT NULL DEFAULT 0,
    token_verificacion VARCHAR(100) NULL,
    token_recuperacion VARCHAR(100) NULL,
    token_expiracion   DATETIME     NULL,
    CONSTRAINT UQ_Clientes_email    UNIQUE (email),
    CONSTRAINT UQ_Clientes_documento UNIQUE (documento)
);
GO
CREATE INDEX IX_Clientes_email   ON Clientes(email);
CREATE INDEX IX_Clientes_activo  ON Clientes(activo);
GO

-- ============================================================
-- TABLA: Planes (membresías disponibles)
-- ============================================================
IF OBJECT_ID('Planes', 'U') IS NULL
CREATE TABLE Planes (
    id_plan        INT IDENTITY(1,1) PRIMARY KEY,
    nombre         VARCHAR(60)     NOT NULL,
    descripcion    VARCHAR(500)    NULL,
    precio_mensual DECIMAL(10,2)   NOT NULL,
    precio_anual   DECIMAL(10,2)   NULL,
    duracion_dias  INT             NOT NULL DEFAULT 30,
    max_clases_mes INT             NULL,          -- NULL = ilimitado
    acceso_clases  BIT             NOT NULL DEFAULT 1,
    acceso_sauna   BIT             NOT NULL DEFAULT 0,
    entrenador_personal BIT        NOT NULL DEFAULT 0,
    color_badge    VARCHAR(7)      NULL DEFAULT '#e8ff00',
    icono          VARCHAR(30)     NULL,
    destacado      BIT             NOT NULL DEFAULT 0,
    activo         BIT             NOT NULL DEFAULT 1,
    orden_display  INT             NOT NULL DEFAULT 0
);
GO

-- ============================================================
-- TABLA: Membresias (relación cliente ↔ plan)
-- ============================================================
IF OBJECT_ID('Membresias', 'U') IS NULL
CREATE TABLE Membresias (
    id_membresia   INT IDENTITY(1,1) PRIMARY KEY,
    id_cliente     INT          NOT NULL REFERENCES Clientes(id_cliente),
    id_plan        INT          NOT NULL REFERENCES Planes(id_plan),
    fecha_inicio   DATE         NOT NULL,
    fecha_fin      DATE         NOT NULL,
    estado         VARCHAR(20)  NOT NULL DEFAULT 'PENDIENTE',
                   -- PENDIENTE, ACTIVA, VENCIDA, CANCELADA, SUSPENDIDA
    renovacion_auto BIT         NOT NULL DEFAULT 0,
    precio_pagado  DECIMAL(10,2) NULL,
    notas          VARCHAR(300) NULL,
    fecha_creacion DATETIME     NOT NULL DEFAULT GETDATE()
);
GO
CREATE INDEX IX_Membresias_cliente ON Membresias(id_cliente);
CREATE INDEX IX_Membresias_estado  ON Membresias(estado);
CREATE INDEX IX_Membresias_fechas  ON Membresias(fecha_inicio, fecha_fin);
GO

-- ============================================================
-- TABLA: Pagos
-- ============================================================
IF OBJECT_ID('Pagos', 'U') IS NULL
CREATE TABLE Pagos (
    id_pago            INT IDENTITY(1,1) PRIMARY KEY,
    id_membresia       INT           NOT NULL REFERENCES Membresias(id_membresia),
    referencia_pago    VARCHAR(100)  NOT NULL,
    referencia_pasarela VARCHAR(150) NULL,        -- ID de Wompi/PayU
    metodo_pago        VARCHAR(20)   NOT NULL,    -- BANCOLOMBIA, PSE, NEQUI
    monto              DECIMAL(10,2) NOT NULL,
    moneda             CHAR(3)       NOT NULL DEFAULT 'COP',
    estado_pago        VARCHAR(20)   NOT NULL DEFAULT 'PENDIENTE',
                       -- PENDIENTE, APROBADO, RECHAZADO, ANULADO, ERROR
    descripcion_estado VARCHAR(200)  NULL,
    fecha_pago         DATETIME      NOT NULL DEFAULT GETDATE(),
    fecha_confirmacion DATETIME      NULL,
    respuesta_pasarela NVARCHAR(MAX) NULL,        -- JSON completo del webhook
    ip_cliente         VARCHAR(45)   NULL,
    user_agent         VARCHAR(300)  NULL,
    CONSTRAINT UQ_Pagos_referencia UNIQUE (referencia_pago)
);
GO
CREATE INDEX IX_Pagos_membresia ON Pagos(id_membresia);
CREATE INDEX IX_Pagos_estado    ON Pagos(estado_pago);
CREATE INDEX IX_Pagos_fecha     ON Pagos(fecha_pago);
GO

-- ============================================================
-- TABLA: Entrenadores
-- ============================================================
IF OBJECT_ID('Entrenadores', 'U') IS NULL
CREATE TABLE Entrenadores (
    id_entrenador  INT IDENTITY(1,1) PRIMARY KEY,
    id_cliente     INT          NULL REFERENCES Clientes(id_cliente),
    nombres        VARCHAR(80)  NOT NULL,
    apellidos      VARCHAR(80)  NOT NULL,
    especialidad   VARCHAR(80)  NULL,
    bio            VARCHAR(800) NULL,
    certificaciones VARCHAR(300) NULL,
    foto_url       VARCHAR(255) NULL,
    email          VARCHAR(150) NULL,
    telefono       VARCHAR(20)  NULL,
    calificacion   DECIMAL(2,1) NOT NULL DEFAULT 5.0,
    años_experiencia INT        NULL,
    activo         BIT          NOT NULL DEFAULT 1,
    orden_display  INT          NOT NULL DEFAULT 0
);
GO

-- ============================================================
-- TABLA: Clases
-- ============================================================
IF OBJECT_ID('Clases', 'U') IS NULL
CREATE TABLE Clases (
    id_clase       INT IDENTITY(1,1) PRIMARY KEY,
    id_entrenador  INT          NULL REFERENCES Entrenadores(id_entrenador),
    nombre         VARCHAR(80)  NOT NULL,
    descripcion    VARCHAR(400) NULL,
    tipo           VARCHAR(40)  NULL,   -- Yoga, CrossFit, Spinning, Zumba, etc.
    nivel          VARCHAR(20)  NULL,   -- Principiante, Intermedio, Avanzado
    dia_semana     TINYINT      NOT NULL,  -- 1=Lun … 7=Dom
    hora_inicio    TIME         NOT NULL,
    duracion_min   INT          NOT NULL DEFAULT 60,
    cupo_maximo    INT          NOT NULL DEFAULT 20,
    salon          VARCHAR(40)  NULL,
    color          VARCHAR(7)   NULL DEFAULT '#e8ff00',
    activa         BIT          NOT NULL DEFAULT 1
);
GO

-- ============================================================
-- TABLA: Reservas
-- ============================================================
IF OBJECT_ID('Reservas', 'U') IS NULL
CREATE TABLE Reservas (
    id_reserva    INT IDENTITY(1,1) PRIMARY KEY,
    id_cliente    INT         NOT NULL REFERENCES Clientes(id_cliente),
    id_clase      INT         NOT NULL REFERENCES Clases(id_clase),
    fecha_clase   DATE        NOT NULL,
    estado        VARCHAR(20) NOT NULL DEFAULT 'CONFIRMADA',
                  -- CONFIRMADA, CANCELADA, PENDIENTE, LISTA_ESPERA
    fecha_reserva DATETIME    NOT NULL DEFAULT GETDATE(),
    asistio       BIT         NULL,
    CONSTRAINT UQ_Reservas_cliente_clase_fecha UNIQUE (id_cliente, id_clase, fecha_clase)
);
GO
CREATE INDEX IX_Reservas_cliente ON Reservas(id_cliente);
CREATE INDEX IX_Reservas_clase   ON Reservas(id_clase, fecha_clase);
GO

-- ============================================================
-- TABLA: Asistencia (registro de entrada al gimnasio)
-- ============================================================
IF OBJECT_ID('Asistencia', 'U') IS NULL
CREATE TABLE Asistencia (
    id_asistencia    INT IDENTITY(1,1) PRIMARY KEY,
    id_cliente       INT         NOT NULL REFERENCES Clientes(id_cliente),
    fecha_entrada    DATETIME    NOT NULL DEFAULT GETDATE(),
    fecha_salida     DATETIME    NULL,
    metodo_registro  VARCHAR(20) NOT NULL DEFAULT 'MANUAL', -- MANUAL, QR, TARJETA
    registrado_por   INT         NULL REFERENCES Clientes(id_cliente)
);
GO
CREATE INDEX IX_Asistencia_cliente ON Asistencia(id_cliente);
CREATE INDEX IX_Asistencia_fecha   ON Asistencia(fecha_entrada);
GO

-- ============================================================
-- TABLA: Logs_Auditoria
-- ============================================================
IF OBJECT_ID('Logs_Auditoria', 'U') IS NULL
CREATE TABLE Logs_Auditoria (
    id_log           INT IDENTITY(1,1) PRIMARY KEY,
    tabla_afectada   VARCHAR(50)  NOT NULL,
    accion           VARCHAR(10)  NOT NULL,  -- INSERT, UPDATE, DELETE
    id_registro      INT          NULL,
    id_usuario       INT          NULL,
    datos_anteriores NVARCHAR(MAX) NULL,
    datos_nuevos     NVARCHAR(MAX) NULL,
    ip_origen        VARCHAR(45)  NULL,
    fecha_hora       DATETIME     NOT NULL DEFAULT GETDATE()
);
GO
CREATE INDEX IX_Logs_tabla  ON Logs_Auditoria(tabla_afectada);
CREATE INDEX IX_Logs_fecha  ON Logs_Auditoria(fecha_hora);
GO

-- ============================================================
-- TABLA: Configuracion (parámetros del sistema)
-- ============================================================
IF OBJECT_ID('Configuracion', 'U') IS NULL
CREATE TABLE Configuracion (
    clave   VARCHAR(60)   NOT NULL PRIMARY KEY,
    valor   VARCHAR(500)  NOT NULL,
    tipo    VARCHAR(20)   NOT NULL DEFAULT 'string',
    descripcion VARCHAR(200) NULL
);
GO

PRINT 'Schema creado correctamente.';
GO
