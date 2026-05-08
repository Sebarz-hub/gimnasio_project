// ============================================================
//  config/cron.js — Tareas programadas del servidor
//  Ejecuta jobs diarios: alertas de vencimiento, limpieza, etc.
// ============================================================

const { query, sql } = require('./database');
const emailService   = require('./email');

// ── Job: Alertar membresías por vencer ────────────────────────
async function alertarMembresiasVencer() {
  console.log('[cron] Verificando membresías por vencer...');
  try {
    const result = await query(`
      SELECT c.email, c.nombres,
             DATEDIFF(DAY, CAST(GETDATE() AS DATE), m.fecha_fin) AS dias_restantes,
             p.nombre AS plan
      FROM Membresias m
      INNER JOIN Clientes c ON m.id_cliente = c.id_cliente
      INNER JOIN Planes   p ON m.id_plan    = p.id_plan
      WHERE m.estado    = 'ACTIVA'
        AND m.fecha_fin BETWEEN CAST(GETDATE() AS DATE)
                            AND DATEADD(DAY, 7, CAST(GETDATE() AS DATE))
        AND c.activo    = 1
    `);

    for (const row of result.recordset) {
      try {
        await emailService.sendMembershipExpiring(row.email, row.nombres, row.dias_restantes);
        console.log(`[cron] Alerta enviada a ${row.email} (${row.dias_restantes} días)`);
      } catch (e) {
        console.error(`[cron] Error enviando a ${row.email}:`, e.message);
      }
    }

    console.log(`[cron] Alertas enviadas: ${result.recordset.length}`);
  } catch (err) {
    console.error('[cron] Error en alertarMembresiasVencer:', err.message);
  }
}

// ── Job: Marcar membresías vencidas ──────────────────────────
async function marcarMembresiasVencidas() {
  console.log('[cron] Marcando membresías vencidas...');
  try {
    const result = await query(`
      UPDATE Membresias
      SET estado = 'VENCIDA'
      WHERE estado   = 'ACTIVA'
        AND fecha_fin < CAST(GETDATE() AS DATE)
    `);
    console.log(`[cron] Membresías vencidas marcadas: ${result.rowsAffected[0]}`);
  } catch (err) {
    console.error('[cron] Error en marcarMembresiasVencidas:', err.message);
  }
}

// ── Job: Limpiar tokens de recuperación expirados ────────────
async function limpiarTokensExpirados() {
  try {
    await query(`
      UPDATE Clientes
      SET token_recuperacion = NULL, token_expiracion = NULL
      WHERE token_expiracion IS NOT NULL
        AND token_expiracion < GETDATE()
    `);
    console.log('[cron] Tokens de recuperación expirados limpiados.');
  } catch (err) {
    console.error('[cron] Error limpiando tokens:', err.message);
  }
}

// ── Scheduler simple (sin dependencias externas) ─────────────
function startCronJobs() {
  console.log('[cron] Iniciando tareas programadas...');

  // Ejecutar inmediatamente al arrancar
  marcarMembresiasVencidas();
  limpiarTokensExpirados();

  // Cada 24 horas (86400000 ms)
  setInterval(async () => {
    const hora = new Date().getHours();
    // Solo ejecutar entre 7am y 9am
    if (hora >= 7 && hora <= 9) {
      await marcarMembresiasVencidas();
      await alertarMembresiasVencer();
    }
    await limpiarTokensExpirados();
  }, 60 * 60 * 1000); // cada hora verifica si es el momento

  console.log('[cron] ✅ Tareas programadas activas');
}

module.exports = { startCronJobs, alertarMembresiasVencer, marcarMembresiasVencidas };
