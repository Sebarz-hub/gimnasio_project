// ============================================================
//  controllers/auth.extra.controller.js
//  Recuperación de contraseña
// ============================================================

const bcrypt  = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { sql, query } = require('../config/database');
const emailService   = require('../config/email');

// ── POST /api/auth/forgot-password ───────────────────────────
async function forgotPassword(req, res) {
  // Siempre responder OK para no revelar si el email existe
  try {
    const { email } = req.body;
    if (!email) return res.json({ message: 'Si el email existe, recibirás un enlace.' });

    const result = await query(
      'SELECT id_cliente, nombres FROM Clientes WHERE email = @email AND activo = 1',
      { email: { type: sql.VarChar(150), value: email.toLowerCase().trim() } }
    );

    if (result.recordset.length) {
      const { id_cliente, nombres } = result.recordset[0];
      const token    = uuidv4();
      const expiracion = new Date(Date.now() + 30 * 60 * 1000); // 30 min

      await query(
        `UPDATE Clientes
         SET token_recuperacion = @token, token_expiracion = @exp
         WHERE id_cliente = @id`,
        {
          token: { type: sql.VarChar(100), value: token },
          exp:   { type: sql.DateTime,     value: expiracion },
          id:    { type: sql.Int,          value: id_cliente },
        }
      );

      const link = `${process.env.FRONTEND_URL || 'http://localhost:5500'}/recuperar.html?token=${token}`;
      emailService.sendPasswordReset(email, nombres, link).catch(console.error);
    }
  } catch (err) {
    console.error('[forgotPassword]', err.message);
  }

  return res.json({ message: 'Si el email existe, recibirás un enlace de recuperación en los próximos minutos.' });
}

// ── POST /api/auth/reset-password ────────────────────────────
async function resetPassword(req, res) {
  try {
    const { token, contrasena } = req.body;

    if (!token || !contrasena || contrasena.length < 8) {
      return res.status(400).json({ error: 'Token y contraseña (mín. 8 caracteres) requeridos.' });
    }

    const result = await query(
      `SELECT id_cliente FROM Clientes
       WHERE token_recuperacion = @token
         AND token_expiracion   > GETDATE()
         AND activo             = 1`,
      { token: { type: sql.VarChar(100), value: token } }
    );

    if (!result.recordset.length) {
      return res.status(400).json({ error: 'El enlace es inválido o ha expirado. Solicita uno nuevo.' });
    }

    const { id_cliente } = result.recordset[0];
    const hash = await bcrypt.hash(contrasena, 12);

    await query(
      `UPDATE Clientes
       SET contrasena_hash      = @hash,
           token_recuperacion   = NULL,
           token_expiracion     = NULL
       WHERE id_cliente = @id`,
      {
        hash: { type: sql.VarChar(255), value: hash },
        id:   { type: sql.Int,          value: id_cliente },
      }
    );

    return res.json({ message: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.' });

  } catch (err) {
    console.error('[resetPassword]', err.message);
    return res.status(500).json({ error: 'Error al restablecer la contraseña.' });
  }
}

module.exports = { forgotPassword, resetPassword };
