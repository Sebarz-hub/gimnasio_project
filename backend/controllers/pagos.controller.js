// ============================================================
//  controllers/pagos.controller.js — Wompi Integration
// ============================================================

const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const { sql, execSP, query } = require('../config/database');
const emailService = require('../config/email');

const WOMPI_PRIVATE_KEY  = process.env.WOMPI_PRIVATE_KEY;
const WOMPI_EVENTS_SECRET = process.env.WOMPI_EVENTS_SECRET;
const WOMPI_BASE_URL     = process.env.WOMPI_BASE_URL || 'https://sandbox.wompi.co/v1';

// ── POST /api/pagos/iniciar ───────────────────────────────────
async function iniciarPago(req, res) {
  try {
    const { id_plan, metodo_pago } = req.body;
    const id_cliente = req.user.id;

    if (!id_plan || !metodo_pago) {
      return res.status(400).json({ error: 'id_plan y metodo_pago son requeridos.' });
    }

    const metodosValidos = ['BANCOLOMBIA_TRANSFER', 'PSE', 'NEQUI'];
    if (!metodosValidos.includes(metodo_pago)) {
      return res.status(400).json({ error: `Método de pago inválido. Use: ${metodosValidos.join(', ')}` });
    }

    // Obtener precio del plan
    const planResult = await query(
      'SELECT id_plan, nombre, precio_mensual FROM Planes WHERE id_plan = @id AND activo = 1',
      { id: { type: sql.Int, value: id_plan } }
    );
    if (!planResult.recordset.length) {
      return res.status(404).json({ error: 'Plan no encontrado.' });
    }
    const plan = planResult.recordset[0];
    const monto = parseFloat(plan.precio_mensual);

    // Obtener datos del cliente
    const clienteResult = await query(
      'SELECT nombres, apellidos, email, telefono, documento FROM Clientes WHERE id_cliente = @id',
      { id: { type: sql.Int, value: id_cliente } }
    );
    const cliente = clienteResult.recordset[0];

    // Generar referencia única
    const referencia = `GYM-${uuidv4().split('-')[0].toUpperCase()}-${Date.now()}`;
    const ip_cliente = req.ip || req.connection.remoteAddress;

    // Crear membresía y pago PENDIENTE en BD
    const spResult = await execSP('sp_IniciarPago', {
      id_cliente:      { type: sql.Int,          value: id_cliente },
      id_plan:         { type: sql.Int,          value: id_plan },
      metodo_pago:     { type: sql.VarChar(20),  value: metodo_pago },
      referencia_pago: { type: sql.VarChar(100), value: referencia },
      monto:           { type: sql.Decimal(10,2),value: monto },
      ip_cliente:      { type: sql.VarChar(45),  value: ip_cliente },
    }, {
      id_membresia: sql.Int,
      id_pago:      sql.Int,
      resultado:    sql.VarChar(100),
    });

    const { id_membresia, id_pago, resultado } = spResult.output;

    if (resultado === 'MEMBRESIA_YA_ACTIVA') {
      return res.status(409).json({ error: 'Ya tiene una membresía activa.' });
    }
    if (resultado !== 'OK') {
      return res.status(500).json({ error: 'No se pudo crear el proceso de pago.' });
    }

    // Crear transacción en Wompi según método
    const wompiResponse = await crearTransaccionWompi({
      metodo_pago,
      monto,
      referencia,
      cliente,
      plan,
    });

    if (!wompiResponse.success) {
      return res.status(502).json({ error: 'Error al conectar con la pasarela de pagos.', detalle: wompiResponse.error });
    }

    return res.json({
      mensaje:       'Proceso de pago iniciado.',
      referencia,
      id_membresia,
      id_pago,
      redirect_url:  wompiResponse.redirect_url || null,
      wompi_id:      wompiResponse.id || null,
      status:        wompiResponse.status || 'PENDING',
    });

  } catch (err) {
    console.error('[iniciarPago]', err.message);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
}

// ── Helper: crear transacción en Wompi ───────────────────────
async function crearTransaccionWompi({ metodo_pago, monto, referencia, cliente, plan }) {
  try {
    const montoEnCentavos = Math.round(monto * 100);

    const body = {
      amount_in_cents: montoEnCentavos,
      currency: 'COP',
      customer_email: cliente.email,
      reference: referencia,
      payment_method: buildPaymentMethod(metodo_pago, cliente),
      redirect_url: `${process.env.APP_URL}/pago-resultado.html?ref=${referencia}`,
      customer_data: {
        full_name:    `${cliente.nombres} ${cliente.apellidos}`,
        phone_number: cliente.telefono || '',
        legal_id:     cliente.documento || '',
        legal_id_type:'CC',
      },
    };

    const response = await fetch(`${WOMPI_BASE_URL}/transactions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${WOMPI_PRIVATE_KEY}`,
        'Content-Type':  'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      return { success: false, error: data.error?.messages || 'Error Wompi' };
    }

    const tx = data.data;
    return {
      success:      true,
      id:           tx.id,
      status:       tx.status,
      redirect_url: tx.payment_method?.extra?.redirect_url || tx.payment_link_url || null,
    };

  } catch (err) {
    return { success: false, error: err.message };
  }
}

function buildPaymentMethod(metodo, cliente) {
  switch (metodo) {
    case 'NEQUI':
      return { type: 'NEQUI', phone_number: cliente.telefono };
    case 'PSE':
      return {
        type: 'PSE',
        user_type: 0,
        user_legal_id_type: 'CC',
        user_legal_id: cliente.documento,
        financial_institution_code: '1007', // Placeholder, el cliente lo elige en frontend
        payment_description: 'Membresía FitPro Gym',
      };
    case 'BANCOLOMBIA_TRANSFER':
      return { type: 'BANCOLOMBIA_TRANSFER', user_type: 'PERSON' };
    default:
      return { type: metodo };
  }
}

// ── POST /api/pagos/webhook ───────────────────────────────────
// Llamado automáticamente por Wompi cuando cambia el estado
async function webhook(req, res) {
  try {
    // El body llega como Buffer (raw) para verificar firma
    const rawBody  = req.body;
    const bodyStr  = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : JSON.stringify(rawBody);
    const event    = JSON.parse(bodyStr);

    // Verificar firma HMAC-SHA256
    const signature = req.headers['x-event-checksum'];
    const expected  = crypto
      .createHmac('sha256', WOMPI_EVENTS_SECRET)
      .update(bodyStr)
      .digest('hex');

    if (signature !== expected) {
      console.warn('[webhook] Firma inválida');
      return res.status(401).json({ error: 'Firma inválida.' });
    }

    if (event.event !== 'transaction.updated') {
      return res.json({ message: 'Evento ignorado.' });
    }

    const tx = event.data?.transaction;
    if (!tx) return res.status(400).json({ error: 'Datos de transacción faltantes.' });

    // Mapear estado Wompi → nuestro estado
    const estadoMap = {
      APPROVED: 'APROBADO',
      DECLINED: 'RECHAZADO',
      VOIDED:   'ANULADO',
      ERROR:    'ERROR',
    };
    const nuevoEstado = estadoMap[tx.status] || 'ERROR';

    const spResult = await execSP('sp_ConfirmarPago', {
      referencia_pago:      { type: sql.VarChar(100), value: tx.reference },
      referencia_pasarela:  { type: sql.VarChar(150), value: tx.id },
      estado:               { type: sql.VarChar(20),  value: nuevoEstado },
      descripcion_estado:   { type: sql.VarChar(200), value: tx.status_message || '' },
      respuesta_pasarela:   { type: sql.NVarChar(sql.MAX), value: JSON.stringify(tx) },
    }, {
      resultado: sql.VarChar(100),
    });

    const { resultado } = spResult.output;

    if (resultado === 'OK' && nuevoEstado === 'APROBADO') {
      // Obtener datos del cliente para enviar email de bienvenida
      const pagoInfo = await query(
        `SELECT c.email, c.nombres, p.nombre AS plan
         FROM Pagos pg
         INNER JOIN Membresias m ON pg.id_membresia = m.id_membresia
         INNER JOIN Clientes c ON m.id_cliente = c.id_cliente
         INNER JOIN Planes p ON m.id_plan = p.id_plan
         WHERE pg.referencia_pago = @ref`,
        { ref: { type: sql.VarChar(100), value: tx.reference } }
      );
      if (pagoInfo.recordset.length) {
        const { email, nombres, plan } = pagoInfo.recordset[0];
        emailService.sendPaymentConfirmation(email, nombres, plan, tx.reference).catch(console.error);
      }
    }

    return res.json({ message: 'Webhook procesado.', resultado });

  } catch (err) {
    console.error('[webhook]', err.message);
    return res.status(500).json({ error: 'Error procesando webhook.' });
  }
}

// ── GET /api/pagos/estado/:referencia ────────────────────────
async function getEstadoPago(req, res) {
  try {
    const { referencia } = req.params;
    const result = await query(
      `SELECT p.referencia_pago, p.metodo_pago, p.monto, p.estado_pago,
              p.fecha_pago, p.fecha_confirmacion,
              pl.nombre AS plan, m.fecha_inicio, m.fecha_fin
       FROM Pagos p
       INNER JOIN Membresias m ON p.id_membresia = m.id_membresia
       INNER JOIN Planes pl ON m.id_plan = pl.id_plan
       WHERE p.referencia_pago = @ref AND m.id_cliente = @id_cliente`,
      {
        ref:        { type: sql.VarChar(100), value: referencia },
        id_cliente: { type: sql.Int,          value: req.user.id },
      }
    );
    if (!result.recordset.length) {
      return res.status(404).json({ error: 'Pago no encontrado.' });
    }
    return res.json(result.recordset[0]);
  } catch (err) {
    return res.status(500).json({ error: 'Error al consultar pago.' });
  }
}

// ── GET /api/pagos/historial ──────────────────────────────────
async function getHistorial(req, res) {
  try {
    const result = await query(
      `SELECT p.referencia_pago, p.metodo_pago, p.monto, p.estado_pago,
              p.fecha_pago, p.fecha_confirmacion, pl.nombre AS plan
       FROM Pagos p
       INNER JOIN Membresias m ON p.id_membresia = m.id_membresia
       INNER JOIN Planes pl ON m.id_plan = pl.id_plan
       WHERE m.id_cliente = @id
       ORDER BY p.fecha_pago DESC`,
      { id: { type: sql.Int, value: req.user.id } }
    );
    return res.json(result.recordset);
  } catch (err) {
    return res.status(500).json({ error: 'Error al obtener historial.' });
  }
}

module.exports = { iniciarPago, webhook, getEstadoPago, getHistorial };
