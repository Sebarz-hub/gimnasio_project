-- ============================================================
--  SISTEMA WEB GIMNASIO — SQL SERVER
--  Archivo: 02_stored_procedures.sql
--  Descripción: Stored Procedures principales
-- ============================================================

USE GimnasioDB;
GO

-- ============================================================
-- SP: Registrar nuevo cliente
-- ============================================================
CREATE OR ALTER PROCEDURE sp_RegistrarCliente
    @nombres         VARCHAR(80),
    @apellidos       VARCHAR(80),
    @email           VARCHAR(150),
    @telefono        VARCHAR(20),
    @documento       VARCHAR(20),
    @tipo_documento  VARCHAR(10),
    @contrasena_hash VARCHAR(255),
    @token_verificacion VARCHAR(100),
    @id_cliente      INT OUTPUT,
    @resultado       VARCHAR(100) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF EXISTS (SELECT 1 FROM Clientes WHERE email = @email)
        BEGIN
            SET @resultado = 'EMAIL_DUPLICADO';
            SET @id_cliente = 0;
            RETURN;
        END

        IF EXISTS (SELECT 1 FROM Clientes WHERE documento = @documento AND documento IS NOT NULL)
        BEGIN
            SET @resultado = 'DOCUMENTO_DUPLICADO';
            SET @id_cliente = 0;
            RETURN;
        END

        INSERT INTO Clientes (nombres, apellidos, email, telefono, documento,
                               tipo_documento, contrasena_hash, token_verificacion)
        VALUES (@nombres, @apellidos, @email, @telefono, @documento,
                @tipo_documento, @contrasena_hash, @token_verificacion);

        SET @id_cliente = SCOPE_IDENTITY();
        SET @resultado  = 'OK';

    END TRY
    BEGIN CATCH
        SET @resultado  = 'ERROR: ' + ERROR_MESSAGE();
        SET @id_cliente = 0;
    END CATCH
END;
GO

-- ============================================================
-- SP: Iniciar pago
-- ============================================================
CREATE OR ALTER PROCEDURE sp_IniciarPago
    @id_cliente       INT,
    @id_plan          INT,
    @metodo_pago      VARCHAR(20),
    @referencia_pago  VARCHAR(100),
    @monto            DECIMAL(10,2),
    @ip_cliente       VARCHAR(45),
    @id_membresia     INT OUTPUT,
    @id_pago          INT OUTPUT,
    @resultado        VARCHAR(100) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        -- Verificar que el cliente exista y esté activo
        IF NOT EXISTS (SELECT 1 FROM Clientes WHERE id_cliente = @id_cliente AND activo = 1)
        BEGIN
            ROLLBACK TRANSACTION;
            SET @resultado = 'CLIENTE_NO_VALIDO';
            RETURN;
        END

        -- Verificar que no haya una membresía activa para este plan
        IF EXISTS (
            SELECT 1 FROM Membresias
            WHERE id_cliente = @id_cliente AND estado = 'ACTIVA' AND fecha_fin >= CAST(GETDATE() AS DATE)
        )
        BEGIN
            ROLLBACK TRANSACTION;
            SET @resultado = 'MEMBRESIA_YA_ACTIVA';
            RETURN;
        END

        -- Calcular fecha fin según el plan
        DECLARE @duracion_dias INT;
        SELECT @duracion_dias = duracion_dias FROM Planes WHERE id_plan = @id_plan AND activo = 1;

        IF @duracion_dias IS NULL
        BEGIN
            ROLLBACK TRANSACTION;
            SET @resultado = 'PLAN_NO_VALIDO';
            RETURN;
        END

        -- Crear membresía en estado PENDIENTE
        INSERT INTO Membresias (id_cliente, id_plan, fecha_inicio, fecha_fin, estado, precio_pagado)
        VALUES (
            @id_cliente,
            @id_plan,
            CAST(GETDATE() AS DATE),
            DATEADD(DAY, @duracion_dias, CAST(GETDATE() AS DATE)),
            'PENDIENTE',
            @monto
        );
        SET @id_membresia = SCOPE_IDENTITY();

        -- Crear registro de pago
        INSERT INTO Pagos (id_membresia, referencia_pago, metodo_pago, monto, estado_pago, ip_cliente)
        VALUES (@id_membresia, @referencia_pago, @metodo_pago, @monto, 'PENDIENTE', @ip_cliente);
        SET @id_pago = SCOPE_IDENTITY();

        COMMIT TRANSACTION;
        SET @resultado = 'OK';

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SET @resultado    = 'ERROR: ' + ERROR_MESSAGE();
        SET @id_membresia = 0;
        SET @id_pago      = 0;
    END CATCH
END;
GO

-- ============================================================
-- SP: Confirmar pago (llamado desde webhook)
-- ============================================================
CREATE OR ALTER PROCEDURE sp_ConfirmarPago
    @referencia_pago      VARCHAR(100),
    @referencia_pasarela  VARCHAR(150),
    @estado               VARCHAR(20),       -- APROBADO | RECHAZADO | ANULADO
    @descripcion_estado   VARCHAR(200),
    @respuesta_pasarela   NVARCHAR(MAX),
    @resultado            VARCHAR(100) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @id_pago      INT;
        DECLARE @id_membresia INT;
        DECLARE @estado_actual VARCHAR(20);

        SELECT
            @id_pago      = id_pago,
            @id_membresia = id_membresia,
            @estado_actual = estado_pago
        FROM Pagos
        WHERE referencia_pago = @referencia_pago;

        IF @id_pago IS NULL
        BEGIN
            ROLLBACK TRANSACTION;
            SET @resultado = 'REFERENCIA_NO_ENCONTRADA';
            RETURN;
        END

        -- Idempotencia: si ya fue procesado, no hacer nada
        IF @estado_actual IN ('APROBADO', 'RECHAZADO', 'ANULADO')
        BEGIN
            ROLLBACK TRANSACTION;
            SET @resultado = 'YA_PROCESADO';
            RETURN;
        END

        -- Actualizar pago
        UPDATE Pagos
        SET estado_pago         = @estado,
            descripcion_estado  = @descripcion_estado,
            referencia_pasarela = @referencia_pasarela,
            respuesta_pasarela  = @respuesta_pasarela,
            fecha_confirmacion  = GETDATE()
        WHERE id_pago = @id_pago;

        -- Actualizar membresía según resultado del pago
        IF @estado = 'APROBADO'
        BEGIN
            UPDATE Membresias
            SET estado = 'ACTIVA'
            WHERE id_membresia = @id_membresia;
        END
        ELSE
        BEGIN
            UPDATE Membresias
            SET estado = 'CANCELADA'
            WHERE id_membresia = @id_membresia;
        END

        COMMIT TRANSACTION;
        SET @resultado = 'OK';

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SET @resultado = 'ERROR: ' + ERROR_MESSAGE();
    END CATCH
END;
GO

-- ============================================================
-- SP: Reservar clase
-- ============================================================
CREATE OR ALTER PROCEDURE sp_ReservarClase
    @id_cliente    INT,
    @id_clase      INT,
    @fecha_clase   DATE,
    @id_reserva    INT OUTPUT,
    @resultado     VARCHAR(100) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        -- Verificar membresía activa
        IF NOT EXISTS (
            SELECT 1 FROM Membresias m
            INNER JOIN Planes p ON m.id_plan = p.id_plan
            WHERE m.id_cliente = @id_cliente
              AND m.estado = 'ACTIVA'
              AND m.fecha_fin >= CAST(GETDATE() AS DATE)
              AND p.acceso_clases = 1
        )
        BEGIN
            ROLLBACK TRANSACTION;
            SET @resultado = 'SIN_MEMBRESIA_ACTIVA';
            RETURN;
        END

        -- Verificar que no esté ya reservado
        IF EXISTS (
            SELECT 1 FROM Reservas
            WHERE id_cliente = @id_cliente AND id_clase = @id_clase
              AND fecha_clase = @fecha_clase AND estado != 'CANCELADA'
        )
        BEGIN
            ROLLBACK TRANSACTION;
            SET @resultado = 'YA_RESERVADO';
            RETURN;
        END

        -- Contar cupos disponibles
        DECLARE @cupo_maximo INT;
        DECLARE @reservas_actuales INT;
        SELECT @cupo_maximo = cupo_maximo FROM Clases WHERE id_clase = @id_clase AND activa = 1;
        SELECT @reservas_actuales = COUNT(*)
        FROM Reservas
        WHERE id_clase = @id_clase AND fecha_clase = @fecha_clase AND estado = 'CONFIRMADA';

        IF @cupo_maximo IS NULL
        BEGIN
            ROLLBACK TRANSACTION;
            SET @resultado = 'CLASE_NO_ENCONTRADA';
            RETURN;
        END

        IF @reservas_actuales >= @cupo_maximo
        BEGIN
            ROLLBACK TRANSACTION;
            SET @resultado = 'CUPO_LLENO';
            RETURN;
        END

        INSERT INTO Reservas (id_cliente, id_clase, fecha_clase, estado)
        VALUES (@id_cliente, @id_clase, @fecha_clase, 'CONFIRMADA');
        SET @id_reserva = SCOPE_IDENTITY();

        COMMIT TRANSACTION;
        SET @resultado = 'OK';

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SET @resultado = 'ERROR: ' + ERROR_MESSAGE();
        SET @id_reserva = 0;
    END CATCH
END;
GO

-- ============================================================
-- SP: KPIs del admin
-- ============================================================
CREATE OR ALTER PROCEDURE sp_GetKPIs
AS
BEGIN
    SET NOCOUNT ON;
    SELECT
        (SELECT COUNT(*) FROM Clientes WHERE activo = 1) AS total_clientes,
        (SELECT COUNT(*) FROM Membresias WHERE estado = 'ACTIVA' AND fecha_fin >= CAST(GETDATE() AS DATE)) AS membresias_activas,
        (SELECT ISNULL(SUM(monto), 0) FROM Pagos
         WHERE estado_pago = 'APROBADO'
           AND MONTH(fecha_confirmacion) = MONTH(GETDATE())
           AND YEAR(fecha_confirmacion)  = YEAR(GETDATE())) AS ingresos_mes,
        (SELECT COUNT(*) FROM Clientes
         WHERE MONTH(fecha_registro) = MONTH(GETDATE())
           AND YEAR(fecha_registro)  = YEAR(GETDATE())) AS nuevos_clientes_mes,
        (SELECT COUNT(*) FROM Membresias
         WHERE estado = 'ACTIVA'
           AND fecha_fin BETWEEN CAST(GETDATE() AS DATE) AND DATEADD(DAY, 7, CAST(GETDATE() AS DATE))) AS membresias_por_vencer,
        (SELECT COUNT(*) FROM Reservas
         WHERE fecha_clase = CAST(GETDATE() AS DATE) AND estado = 'CONFIRMADA') AS reservas_hoy;
END;
GO

PRINT 'Stored Procedures creados correctamente.';
GO
