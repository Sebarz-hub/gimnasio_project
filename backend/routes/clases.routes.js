// ============================================================
//  routes/clases.routes.js
// ============================================================
const router = require('express').Router();
const { sql, query, execSP } = require('../config/database');
const { authMiddleware, requireRole } = require('../middleware/auth.middleware');

// GET /api/clases — público
router.get('/', async (req, res) => {
  try {
    const result = await query(`SELECT * FROM vw_ClasesDisponibles ORDER BY dia_semana, hora_inicio`);
    res.json(result.recordset);
  } catch { res.status(500).json({ error: 'Error al obtener clases.' }); }
});

// GET /api/clases/:id/cupos?fecha=YYYY-MM-DD
router.get('/:id/cupos', async (req, res) => {
  try {
    const { fecha } = req.query;
    if (!fecha) return res.status(400).json({ error: 'Parámetro fecha requerido.' });
    const result = await query(
      `SELECT
        c.cupo_maximo,
        (SELECT COUNT(*) FROM Reservas r
         WHERE r.id_clase = c.id_clase AND r.fecha_clase = @fecha AND r.estado = 'CONFIRMADA') AS reservas_actuales
       FROM Clases c WHERE c.id_clase = @id AND c.activa = 1`,
      {
        id:    { type: sql.Int,  value: parseInt(req.params.id) },
        fecha: { type: sql.Date, value: new Date(fecha) },
      }
    );
    if (!result.recordset.length) return res.status(404).json({ error: 'Clase no encontrada.' });
    const { cupo_maximo, reservas_actuales } = result.recordset[0];
    res.json({ cupo_maximo, reservas_actuales, disponibles: cupo_maximo - reservas_actuales });
  } catch { res.status(500).json({ error: 'Error al consultar cupos.' }); }
});

// POST /api/clases/:id/reservar
router.post('/:id/reservar', authMiddleware, async (req, res) => {
  try {
    const { fecha_clase } = req.body;
    if (!fecha_clase) return res.status(400).json({ error: 'fecha_clase requerida.' });

    const spResult = await execSP('sp_ReservarClase', {
      id_cliente:  { type: sql.Int,  value: req.user.id },
      id_clase:    { type: sql.Int,  value: parseInt(req.params.id) },
      fecha_clase: { type: sql.Date, value: new Date(fecha_clase) },
    }, {
      id_reserva: sql.Int,
      resultado:  sql.VarChar(100),
    });

    const { id_reserva, resultado } = spResult.output;
    const mensajes = {
      SIN_MEMBRESIA_ACTIVA: 'Necesita una membresía activa para reservar.',
      YA_RESERVADO:         'Ya tiene una reserva para esta clase en esa fecha.',
      CUPO_LLENO:           'No hay cupos disponibles.',
      CLASE_NO_ENCONTRADA:  'Clase no encontrada.',
    };
    if (resultado !== 'OK') {
      return res.status(400).json({ error: mensajes[resultado] || 'Error al reservar.' });
    }
    res.status(201).json({ message: 'Reserva confirmada.', id_reserva });
  } catch { res.status(500).json({ error: 'Error al reservar clase.' }); }
});

// DELETE /api/clases/reservas/:id
router.delete('/reservas/:id', authMiddleware, async (req, res) => {
  try {
    const result = await query(
      `UPDATE Reservas SET estado = 'CANCELADA'
       WHERE id_reserva = @id AND id_cliente = @cliente AND estado = 'CONFIRMADA'`,
      {
        id:      { type: sql.Int, value: parseInt(req.params.id) },
        cliente: { type: sql.Int, value: req.user.id },
      }
    );
    if (!result.rowsAffected[0]) return res.status(404).json({ error: 'Reserva no encontrada.' });
    res.json({ message: 'Reserva cancelada.' });
  } catch { res.status(500).json({ error: 'Error al cancelar reserva.' }); }
});

module.exports = router;
