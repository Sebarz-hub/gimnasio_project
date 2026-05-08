// ============================================================
//  routes/planes.routes.js
// ============================================================
const router = require('express').Router();
const { sql, query } = require('../config/database');
const { authMiddleware, requireRole } = require('../middleware/auth.middleware');

// GET /api/planes — público
router.get('/', async (req, res) => {
  try {
    const result = await query(
      `SELECT id_plan, nombre, descripcion, precio_mensual, precio_anual,
              duracion_dias, max_clases_mes, acceso_clases, acceso_sauna,
              entrenador_personal, color_badge, icono, destacado, orden_display
       FROM Planes WHERE activo = 1 ORDER BY orden_display`
    );
    res.json(result.recordset);
  } catch { res.status(500).json({ error: 'Error al obtener planes.' }); }
});

// POST /api/planes — solo admin
router.post('/', authMiddleware, requireRole('admin','superadmin'), async (req, res) => {
  try {
    const { nombre, descripcion, precio_mensual, precio_anual, duracion_dias,
            acceso_clases, acceso_sauna, entrenador_personal, color_badge, destacado } = req.body;
    await query(
      `INSERT INTO Planes (nombre,descripcion,precio_mensual,precio_anual,duracion_dias,
        acceso_clases,acceso_sauna,entrenador_personal,color_badge,destacado)
       VALUES (@nombre,@desc,@pm,@pa,@dias,@ac,@as,@ep,@color,@dest)`,
      {
        nombre: { type: sql.VarChar(60),   value: nombre },
        desc:   { type: sql.VarChar(500),  value: descripcion || '' },
        pm:     { type: sql.Decimal(10,2), value: precio_mensual },
        pa:     { type: sql.Decimal(10,2), value: precio_anual || null },
        dias:   { type: sql.Int,           value: duracion_dias || 30 },
        ac:     { type: sql.Bit,           value: acceso_clases ? 1 : 0 },
        as_:    { type: sql.Bit,           value: acceso_sauna ? 1 : 0 },
        ep:     { type: sql.Bit,           value: entrenador_personal ? 1 : 0 },
        color:  { type: sql.VarChar(7),    value: color_badge || '#e8ff00' },
        dest:   { type: sql.Bit,           value: destacado ? 1 : 0 },
      }
    );
    res.status(201).json({ message: 'Plan creado.' });
  } catch { res.status(500).json({ error: 'Error al crear plan.' }); }
});

module.exports = router;
