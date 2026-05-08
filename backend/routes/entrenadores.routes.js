// ============================================================
//  routes/entrenadores.routes.js
// ============================================================

const router = require('express').Router();
const { sql, query } = require('../config/database');
const { authMiddleware, requireRole } = require('../middleware/auth.middleware');

// GET /api/entrenadores — público
router.get('/', async (req, res) => {
  try {
    const result = await query(
      `SELECT
         id_entrenador, nombres, apellidos, especialidad,
         bio, certificaciones, foto_url, calificacion, años_experiencia
       FROM Entrenadores
       WHERE activo = 1
       ORDER BY orden_display ASC`
    );
    return res.json(result.recordset);
  } catch (err) {
    console.error('[entrenadores GET /]', err.message);
    return res.status(500).json({ error: 'Error al obtener entrenadores.' });
  }
});

// GET /api/entrenadores/:id — público
router.get('/:id', async (req, res) => {
  try {
    const result = await query(
      `SELECT id_entrenador, nombres, apellidos, especialidad,
              bio, certificaciones, foto_url, calificacion,
              años_experiencia, email, telefono
       FROM Entrenadores
       WHERE id_entrenador = @id AND activo = 1`,
      { id: { type: sql.Int, value: parseInt(req.params.id) } }
    );
    if (!result.recordset.length) {
      return res.status(404).json({ error: 'Entrenador no encontrado.' });
    }
    return res.json(result.recordset[0]);
  } catch (err) {
    console.error('[entrenadores GET /:id]', err.message);
    return res.status(500).json({ error: 'Error al obtener el entrenador.' });
  }
});

// POST /api/entrenadores — solo admin
router.post('/', authMiddleware, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const { nombres, apellidos, especialidad, bio, certificaciones,
            foto_url, años_experiencia, orden_display } = req.body;

    if (!nombres || !apellidos) {
      return res.status(400).json({ error: 'Nombres y apellidos son requeridos.' });
    }

    await query(
      `INSERT INTO Entrenadores
         (nombres, apellidos, especialidad, bio, certificaciones,
          foto_url, años_experiencia, orden_display)
       VALUES (@nombres, @apellidos, @esp, @bio, @certs, @foto, @años, @orden)`,
      {
        nombres:  { type: sql.VarChar(80),  value: nombres.trim() },
        apellidos:{ type: sql.VarChar(80),  value: apellidos.trim() },
        esp:      { type: sql.VarChar(80),  value: especialidad || null },
        bio:      { type: sql.VarChar(800), value: bio || null },
        certs:    { type: sql.VarChar(300), value: certificaciones || null },
        foto:     { type: sql.VarChar(255), value: foto_url || null },
        años:     { type: sql.Int,          value: años_experiencia || null },
        orden:    { type: sql.Int,          value: orden_display || 0 },
      }
    );
    return res.status(201).json({ message: 'Entrenador creado correctamente.' });
  } catch (err) {
    console.error('[entrenadores POST /]', err.message);
    return res.status(500).json({ error: 'Error al crear el entrenador.' });
  }
});

// PUT /api/entrenadores/:id — solo admin
router.put('/:id', authMiddleware, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const { nombres, apellidos, especialidad, bio,
            certificaciones, foto_url, calificacion, años_experiencia } = req.body;

    const result = await query(
      `UPDATE Entrenadores
       SET nombres = @nombres, apellidos = @apellidos, especialidad = @esp,
           bio = @bio, certificaciones = @certs, foto_url = @foto,
           calificacion = @cal, años_experiencia = @años
       WHERE id_entrenador = @id AND activo = 1`,
      {
        nombres:   { type: sql.VarChar(80),   value: nombres },
        apellidos: { type: sql.VarChar(80),   value: apellidos },
        esp:       { type: sql.VarChar(80),   value: especialidad || null },
        bio:       { type: sql.VarChar(800),  value: bio || null },
        certs:     { type: sql.VarChar(300),  value: certificaciones || null },
        foto:      { type: sql.VarChar(255),  value: foto_url || null },
        cal:       { type: sql.Decimal(2, 1), value: calificacion || 5.0 },
        años:      { type: sql.Int,           value: años_experiencia || null },
        id:        { type: sql.Int,           value: parseInt(req.params.id) },
      }
    );
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Entrenador no encontrado.' });
    }
    return res.json({ message: 'Entrenador actualizado correctamente.' });
  } catch (err) {
    console.error('[entrenadores PUT /:id]', err.message);
    return res.status(500).json({ error: 'Error al actualizar el entrenador.' });
  }
});

// DELETE /api/entrenadores/:id — solo admin (soft delete)
router.delete('/:id', authMiddleware, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const result = await query(
      `UPDATE Entrenadores SET activo = 0 WHERE id_entrenador = @id`,
      { id: { type: sql.Int, value: parseInt(req.params.id) } }
    );
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Entrenador no encontrado.' });
    }
    return res.json({ message: 'Entrenador desactivado correctamente.' });
  } catch (err) {
    console.error('[entrenadores DELETE /:id]', err.message);
    return res.status(500).json({ error: 'Error al desactivar el entrenador.' });
  }
});

module.exports = router;
