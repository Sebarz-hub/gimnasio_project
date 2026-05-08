// ============================================================
//  config/wompi.js — Helper completo para la API de Wompi
//  Documentación: https://docs.wompi.co
// ============================================================

const crypto = require('crypto');

const WOMPI_BASE      = process.env.WOMPI_BASE_URL    || 'https://sandbox.wompi.co/v1';
const PRIVATE_KEY     = process.env.WOMPI_PRIVATE_KEY;
const PUBLIC_KEY      = process.env.WOMPI_PUBLIC_KEY;
const EVENTS_SECRET   = process.env.WOMPI_EVENTS_SECRET;

// ── Helper fetch ──────────────────────────────────────────────
async function wompiRequest(method, path, body = null) {
  const opts = {
    method,
    headers: {
      'Authorization': `Bearer ${PRIVATE_KEY}`,
      'Content-Type':  'application/json',
    },
  };
  if (body) opts.body = JSON.stringify(body);

  const res  = await fetch(`${WOMPI_BASE}${path}`, opts);
  const data = await res.json();

  if (!res.ok) {
    const msg = data?.error?.messages?.join(', ') || data?.error || `Error HTTP ${res.status}`;
    throw Object.assign(new Error(msg), { status: res.status, wompiError: data?.error });
  }
  return data.data || data;
}

// ── Acceptance tokens (requerido por Wompi para algunas transacciones) ──
async function getAcceptanceToken() {
  const data = await wompiRequest('GET', `/merchants/${PUBLIC_KEY}`);
  return {
    acceptanceToken:          data.presigned_acceptance?.acceptance_token,
    personalDataAuthToken:    data.presigned_personal_data_auth?.acceptance_token,
  };
}

// ── Crear transacción ─────────────────────────────────────────
async function crearTransaccion({
  metodo_pago,
  monto,
  referencia,
  email,
  nombres,
  apellidos,
  telefono,
  documento,
  redirectUrl,
  descripcion = 'Membresía FitPro Gym',
}) {
  const { acceptanceToken, personalDataAuthToken } = await getAcceptanceToken();
  const montoCentavos = Math.round(parseFloat(monto) * 100);

  const body = {
    amount_in_cents:               montoCentavos,
    currency:                      'COP',
    customer_email:                email,
    reference:                     referencia,
    acceptance_token:              acceptanceToken,
    accept_personal_auth:          personalDataAuthToken,
    redirect_url:                  redirectUrl,
    payment_method:                buildPaymentMethod(metodo_pago, telefono, documento),
    customer_data: {
      full_name:      `${nombres} ${apellidos}`,
      phone_number:   telefono   || '',
      legal_id:       documento  || '',
      legal_id_type:  'CC',
    },
    shipping_address: null,
  };

  return wompiRequest('POST', '/transactions', body);
}

function buildPaymentMethod(metodo, telefono, documento) {
  switch (metodo) {
    case 'NEQUI':
      return {
        type:         'NEQUI',
        phone_number: (telefono || '').replace(/\D/g, '').slice(-10),
      };
    case 'PSE':
      return {
        type:               'PSE',
        user_type:          0,
        user_legal_id_type: 'CC',
        user_legal_id:      documento || '',
        financial_institution_code: '1007',
        payment_description: 'Membresía FitPro Gym',
      };
    case 'BANCOLOMBIA_TRANSFER':
      return {
        type:      'BANCOLOMBIA_TRANSFER',
        user_type: 'PERSON',
        sandbox_status: 'APPROVED', // solo en sandbox para pruebas
      };
    default:
      throw new Error(`Método de pago no soportado: ${metodo}`);
  }
}

// ── Consultar transacción ─────────────────────────────────────
async function getTransaccion(wompiId) {
  return wompiRequest('GET', `/transactions/${wompiId}`);
}

// ── Consultar por referencia ──────────────────────────────────
async function getTransaccionPorReferencia(referencia) {
  const data = await wompiRequest('GET', `/transactions?reference=${referencia}`);
  return Array.isArray(data) ? data[0] : data;
}

// ── Anular transacción (void) ─────────────────────────────────
async function anularTransaccion(wompiId) {
  return wompiRequest('POST', `/transactions/${wompiId}/void`);
}

// ── Verificar firma de webhook ────────────────────────────────
function verificarFirmaWebhook(rawBody, signatureHeader) {
  if (!EVENTS_SECRET) {
    console.warn('[wompi] WOMPI_EVENTS_SECRET no configurado');
    return process.env.NODE_ENV !== 'production'; // en dev, pasar igual
  }

  const expected = crypto
    .createHmac('sha256', EVENTS_SECRET)
    .update(typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8'))
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(signatureHeader || '', 'hex'),
    Buffer.from(expected, 'hex'),
  );
}

// ── Mapear estado Wompi → estado interno ──────────────────────
function mapearEstado(wompiStatus) {
  const mapa = {
    APPROVED: 'APROBADO',
    DECLINED: 'RECHAZADO',
    VOIDED:   'ANULADO',
    ERROR:    'ERROR',
    PENDING:  'PENDIENTE',
  };
  return mapa[wompiStatus] || 'ERROR';
}

// ── Obtener bancos disponibles para PSE ───────────────────────
async function getBancosPSE() {
  return wompiRequest('GET', '/pse/financial_institutions');
}

// ── Generar referencia única ──────────────────────────────────
function generarReferencia(prefijo = 'GYM') {
  const ts   = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefijo}-${ts}-${rand}`;
}

module.exports = {
  crearTransaccion,
  getTransaccion,
  getTransaccionPorReferencia,
  anularTransaccion,
  verificarFirmaWebhook,
  mapearEstado,
  getBancosPSE,
  generarReferencia,
  getAcceptanceToken,
};
