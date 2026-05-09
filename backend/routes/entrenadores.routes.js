const router = require('express').Router();
const { query } = require('../config/database');

router.get('/', async (req, res) => {
  try {
    const result = await query(
      `SELECT
         id_entrenador,
         nombres,
         apellidos,
         especialidad,
         bio,
         certificaciones,
         foto_url,
         calificacion,
         anos_experiencia
       FROM Entrenadores
       WHERE activo = 1
       ORDER BY orden_display ASC`
    );
    res.json(result.recordset);
  } catch (err) {
    console.error('[entrenadores]', err.message);
    res.status(500).json({ error: 'Error al obtener entrenadores.' });
  }
});

module.exports = router;