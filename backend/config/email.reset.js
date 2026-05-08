// ============================================================
//  config/email.reset.js — Email de recuperación de contraseña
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

async function sendPasswordReset(email, nombre, link) {
  await transporter.sendMail({
    from:    FROM,
    to:      email,
    subject: '🔐 Restablece tu contraseña — FitPro Gym',
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;
                  background:#111111;color:#eeeeee;padding:32px;border-radius:8px">
        <h1 style="color:#e8ff00;font-size:24px;margin-bottom:8px">
          Restablecer contraseña
        </h1>
        <p style="color:#aaaaaa;margin-bottom:16px">
          Hola <strong style="color:#ffffff">${nombre}</strong>,
          recibimos una solicitud para restablecer la contraseña de tu cuenta.
        </p>
        <p style="color:#aaaaaa;margin-bottom:24px">
          Este enlace expira en <strong style="color:#ffffff">30 minutos</strong>.
        </p>
        <a href="${link}"
           style="display:inline-block;background:#e8ff00;color:#000000;
                  padding:14px 28px;text-decoration:none;font-weight:bold;
                  border-radius:4px;font-size:15px">
          RESTABLECER CONTRASEÑA
        </a>
        <div style="margin-top:32px;padding-top:24px;border-top:1px solid #2a2a2a">
          <p style="color:#666666;font-size:12px;margin:0">
            Si no solicitaste esto, ignora este mensaje. Tu contraseña no cambiará.
          </p>
        </div>
      </div>
    `,
  });
}

module.exports = { sendPasswordReset };
