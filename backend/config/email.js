// ============================================================
//  config/email.js — Servicio de correo con Nodemailer
// ============================================================

const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host:   process.env.SMTP_HOST || 'smtp.gmail.com',
  port:   parseInt(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const FROM = process.env.EMAIL_FROM || 'FitPro Gym <info@fitprogym.co>';
const APP  = process.env.APP_URL    || 'http://localhost:3000';

async function sendVerification(email, nombre, token) {
  const link = `${APP}/api/auth/verify-email/${token}`;
  await transporter.sendMail({
    from: FROM, to: email,
    subject: '✅ Verifica tu cuenta – FitPro Gym',
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;background:#111;color:#eee;padding:32px;border-radius:8px">
        <h1 style="color:#e8ff00;font-size:28px;margin-bottom:8px">¡Hola, ${nombre}!</h1>
        <p style="color:#aaa">Gracias por unirte a FitPro Gym. Verifica tu email para activar tu cuenta:</p>
        <a href="${link}" style="display:inline-block;margin:24px 0;background:#e8ff00;color:#000;padding:14px 28px;text-decoration:none;font-weight:bold;border-radius:4px">VERIFICAR CUENTA</a>
        <p style="color:#666;font-size:12px">Si no creaste una cuenta, ignora este mensaje.</p>
      </div>`,
  });
}

async function sendPaymentConfirmation(email, nombre, plan, referencia) {
  await transporter.sendMail({
    from: FROM, to: email,
    subject: '🏋️ ¡Pago confirmado! Bienvenido a FitPro Gym',
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;background:#111;color:#eee;padding:32px;border-radius:8px">
        <h1 style="color:#e8ff00;font-size:28px">¡Pago confirmado, ${nombre}!</h1>
        <p style="color:#aaa">Tu membresía <strong style="color:#fff">${plan}</strong> ya está activa.</p>
        <div style="background:#1a1a1a;border:1px solid #333;padding:16px;border-radius:4px;margin:20px 0">
          <p style="margin:0;color:#aaa;font-size:13px">Referencia de pago</p>
          <p style="margin:4px 0 0;color:#e8ff00;font-family:monospace;font-size:16px">${referencia}</p>
        </div>
        <a href="${APP}/dashboard.html" style="display:inline-block;background:#e8ff00;color:#000;padding:14px 28px;text-decoration:none;font-weight:bold;border-radius:4px">VER MI CUENTA</a>
        <p style="color:#666;font-size:12px;margin-top:24px">¡Nos vemos en el gimnasio! 💪</p>
      </div>`,
  });
}

async function sendMembershipExpiring(email, nombre, diasRestantes) {
  await transporter.sendMail({
    from: FROM, to: email,
    subject: `⚠️ Tu membresía vence en ${diasRestantes} días`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;background:#111;color:#eee;padding:32px;border-radius:8px">
        <h1 style="color:#ff4d00;font-size:28px">Tu membresía está por vencer</h1>
        <p style="color:#aaa">Hola <strong style="color:#fff">${nombre}</strong>, tu membresía vence en <strong style="color:#ff4d00">${diasRestantes} días</strong>.</p>
        <p style="color:#aaa">Renueva ahora y no pierdas tu progreso.</p>
        <a href="${APP}/planes.html" style="display:inline-block;margin:20px 0;background:#e8ff00;color:#000;padding:14px 28px;text-decoration:none;font-weight:bold;border-radius:4px">RENOVAR MEMBRESÍA</a>
      </div>`,
  });
}

module.exports = { sendVerification, sendPaymentConfirmation, sendMembershipExpiring };
