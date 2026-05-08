// ============================================================
//  routes/admin.routes.js
// ============================================================
const router = require('express').Router();
const { sql, query, execSP } = require('../config/database');
const { authMiddleware, requireRole } = require('../middleware/auth.middleware');

const soloAdmin = [authMiddleware, requireRole('admin','superadmin')];

// GET /api/admin/kpis
router.get('/kpis', ...soloAdmin, async (req, res) => {
  try {
    const result = await execSP('sp_GetKPIs');
    res.json(result.recordset[0]);
  } catch { res.status(500).json({ error: 'Error al obtener KPIs.' }); }
});

// GET /api/admin/ingresos-mensuales
router.get('/ingresos-mensuales', ...soloAdmin, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM vw_IngresosMensuales ORDER BY anio DESC, mes DESC`);
    res.json(result.recordset);
  } catch { res.status(500).json({ error: 'Error al obtener ingresos.' }); }
});

// GET /api/admin/membresias-por-vencer
router.get('/membresias-por-vencer', ...soloAdmin, async (req, res) => {
  try {
    const result = await query(
      `SELECT * FROM vw_ClientesMembresiaActiva
       WHERE dias_restantes BETWEEN 0 AND 7 ORDER BY dias_restantes`
    );
    res.json(result.recordset);
  } catch { res.status(500).json({ error: 'Error al obtener membresías.' }); }
});

// GET /api/admin/pagos
router.get('/pagos', ...soloAdmin, async (req, res) => {
  try {
    const { estado, metodo, desde, hasta } = req.query;
    let where = 'WHERE 1=1';
    const inputs = {};
    if (estado) { where += ' AND p.estado_pago = @estado'; inputs.estado = { type: sql.VarChar(20), value: estado }; }
    if (metodo) { where += ' AND p.metodo_pago = @metodo'; inputs.metodo = { type: sql.VarChar(20), value: metodo }; }
    if (desde)  { where += ' AND p.fecha_pago >= @desde';  inputs.desde  = { type: sql.DateTime, value: new Date(desde) }; }
    if (hasta)  { where += ' AND p.fecha_pago <= @hasta';  inputs.hasta  = { type: sql.DateTime, value: new Date(hasta) }; }

    const result = await query(
      `SELECT p.id_pago, p.referencia_pago, p.metodo_pago, p.monto,
              p.estado_pago, p.fecha_pago, p.fecha_confirmacion,
              c.nombres + ' ' + c.apellidos AS cliente, c.email,
              pl.nombre AS plan
       FROM Pagos p
       INNER JOIN Membresias m ON p.id_membresia = m.id_membresia
       INNER JOIN Clientes c ON m.id_cliente = c.id_cliente
       INNER JOIN Planes pl ON m.id_plan = pl.id_plan
       ${where}
       ORDER BY p.fecha_pago DESC
       OFFSET 0 ROWS FETCH NEXT 100 ROWS ONLY`,
      inputs
    );
    res.json(result.recordset);
  } catch { res.status(500).json({ error: 'Error al obtener pagos.' }); }
});

// GET /api/admin/exportar-csv?tipo=clientes|pagos
router.get('/exportar-csv', ...soloAdmin, async (req, res) => {
  try {
    const tipo = req.query.tipo || 'clientes';
    let result;
    if (tipo === 'pagos') {
      result = await query(
        `SELECT p.referencia_pago AS Referencia, p.metodo_pago AS Metodo,
                p.monto AS Monto, p.estado_pago AS Estado, p.fecha_pago AS Fecha,
                c.email AS Cliente, pl.nombre AS Plan
         FROM Pagos p
         INNER JOIN Membresias m ON p.id_membresia = m.id_membresia
         INNER JOIN Clientes c ON m.id_cliente = c.id_cliente
         INNER JOIN Planes pl ON m.id_plan = pl.id_plan
         ORDER BY p.fecha_pago DESC`
      );
    } else {
      result = await query(
        `SELECT c.id_cliente AS ID, c.nombres AS Nombres, c.apellidos AS Apellidos,
                c.email AS Email, c.telefono AS Telefono, c.documento AS Documento,
                c.fecha_registro AS FechaRegistro, c.activo AS Activo
         FROM Clientes c WHERE c.id_rol = 1 ORDER BY c.fecha_registro DESC`
      );
    }

    const rows   = result.recordset;
    if (!rows.length) return res.status(404).json({ error: 'Sin datos.' });
    const headers = Object.keys(rows[0]).join(',');
    const csv     = [headers, ...rows.map(r => Object.values(r).map(v => `"${v ?? ''}"`).join(','))].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${tipo}_${Date.now()}.csv"`);
    res.send('\uFEFF' + csv); // BOM para Excel
  } catch { res.status(500).json({ error: 'Error al exportar.' }); }
});

// PATCH /api/admin/clientes/:id/toggle
router.patch('/clientes/:id/toggle', ...soloAdmin, async (req, res) => {
  try {
    await query(
      'UPDATE Clientes SET activo = CASE WHEN activo=1 THEN 0 ELSE 1 END WHERE id_cliente = @id',
      { id: { type: sql.Int, value: parseInt(req.params.id) } }
    );
    res.json({ message: 'Estado actualizado.' });
  } catch { res.status(500).json({ error: 'Error al actualizar cliente.' }); }
});

module.exports = router;
