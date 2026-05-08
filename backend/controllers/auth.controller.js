// ============================================================
//  controllers/auth.controller.js
// ============================================================

const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { sql, execSP, query } = require('../config/database');
const { invalidateToken }    = require('../middleware/auth.middleware');
const emailService           = require('../config/email');

// ── POST /api/auth/register ───────────────────────────────────
async function register(req, res) {
  try {
    const { nombres, apellidos, email, telefono, documento, tipo_documento, contrasena } = req.body;

    if (!nombres || !apellidos || !email || !contrasena) {
      return res.status(400).json({ error: 'Campos obligatorios: nombres, apellidos, email, contrasena.' });
    }
    if (contrasena.length < 8) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres.' });
    }

    const hash              = await bcrypt.hash(contrasena, 12);
    const tokenVerificacion = uuidv4();

    const result = await execSP('sp_RegistrarCliente', {
      nombres:             { type: sql.VarChar(80),  value: nombres.trim() },
      apellidos:           { type: sql.VarChar(80),  value: apellidos.trim() },
      email:               { type: sql.VarChar(150), value: email.toLowerCase().trim() },
      telefono:            { type: sql.VarChar(20),  value: telefono || null },
      documento:           { type: sql.VarChar(20),  value: documento || null },
      tipo_documento:      { type: sql.VarChar(10),  value: tipo_documento || 'CC' },
      contrasena_hash:     { type: sql.VarChar(255), value: hash },
      token_verificacion:  { type: sql.VarChar(100), value: tokenVerificacion },
    }, {
      id_cliente: sql.Int,
      resultado:  sql.VarChar(100),
    });

    const { id_cliente, resultado } = result.output;

    if (resultado === 'EMAIL_DUPLICADO') {
      return res.status(409).json({ error: 'Ya existe una cuenta con ese email.' });
    }
    if (resultado === 'DOCUMENTO_DUPLICADO') {
      return res.status(409).json({ error: 'Ya existe una cuenta con ese documento.' });
    }
    if (resultado !== 'OK') {
      return res.status(500).json({ error: 'Error al crear la cuenta.' });
    }

    // Enviar email de verificación (no bloqueante)
    emailService.sendVerification(email, nombres, tokenVerificacion).catch(console.error);

    return res.status(201).json({
      message:    'Cuenta creada exitosamente. Revise su email para verificar la cuenta.',
      id_cliente,
    });
  } catch (err) {
    console.error('[register]', err.message);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
}

// ── POST /api/auth/login ──────────────────────────────────────
async function login(req, res) {
  try {
    const { email, contrasena } = req.body;

    if (!email || !contrasena) {
      return res.status(400).json({ error: 'Email y contraseña son requeridos.' });
    }

    const result = await query(
      `SELECT id_cliente, nombres, apellidos, email, contrasena_hash, activo,
              r.nombre AS rol, foto_url
       FROM Clientes c
       INNER JOIN Roles r ON c.id_rol = r.id_rol
       WHERE c.email = @email`,
      { email: { type: sql.VarChar(150), value: email.toLowerCase().trim() } }
    );

    if (!result.recordset.length) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    const user = result.recordset[0];

    if (!user.activo) {
      return res.status(403).json({ error: 'Cuenta suspendida. Contacte al gimnasio.' });
    }

    const match = await bcrypt.compare(contrasena, user.contrasena_hash);
    if (!match) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    // Actualizar último acceso
    await query(
      'UPDATE Clientes SET ultimo_acceso = GETDATE() WHERE id_cliente = @id',
      { id: { type: sql.Int, value: user.id_cliente } }
    );

    const payload = {
      id:        user.id_cliente,
      email:     user.email,
      nombre:    user.nombres,
      rol:       user.rol,
    };

    const accessToken  = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '24h' });
    const refreshToken = jwt.sign({ id: user.id_cliente }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' });

    return res.json({
      token:        accessToken,
      refreshToken,
      user: {
        id:       user.id_cliente,
        nombres:  user.nombres,
        apellidos:user.apellidos,
        email:    user.email,
        rol:      user.rol,
        foto_url: user.foto_url,
      },
    });
  } catch (err) {
    console.error('[login]', err.message);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
}

// ── POST /api/auth/logout ─────────────────────────────────────
function logout(req, res) {
  invalidateToken(req.token);
  return res.json({ message: 'Sesión cerrada exitosamente.' });
}

// ── GET /api/auth/verify-email/:token ─────────────────────────
async function verifyEmail(req, res) {
  try {
    const { token } = req.params;
    const result = await query(
      `UPDATE Clientes SET email_verificado = 1, token_verificacion = NULL
       WHERE token_verificacion = @token AND email_verificado = 0`,
      { token: { type: sql.VarChar(100), value: token } }
    );
    if (result.rowsAffected[0] === 0) {
      return res.status(400).json({ error: 'Token inválido o ya verificado.' });
    }
    return res.json({ message: 'Email verificado correctamente.' });
  } catch (err) {
    return res.status(500).json({ error: 'Error al verificar email.' });
  }
}

module.exports = { register, login, logout, verifyEmail };
