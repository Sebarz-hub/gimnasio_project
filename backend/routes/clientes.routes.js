// ============================================================
//  routes/clientes.routes.js
// ============================================================
const router = require('express').Router();
const { sql, query } = require('../config/database');
const { authMiddleware, requireRole } = require('../middleware/auth.middleware');

// GET /api/clientes/perfil — propio perfil
router.get('/perfil', authMiddleware, async (req, res) => {
  try {
    const result = await query(
      `SELECT c.id_cliente, c.nombres, c.apellidos, c.email, c.telefono,
              c.documento, c.tipo_documento, c.foto_url, c.fecha_nacimiento,
              c.genero, c.fecha_registro,
              m.id_membresia, m.estado AS estado_membresia,
              m.fecha_inicio, m.fecha_fin,
              DATEDIFF(DAY, CAST(GETDATE() AS DATE), m.fecha_fin) AS dias_restantes,
              p.nombre AS plan
       FROM Clientes c
       LEFT JOIN Membresias m ON c.id_cliente = m.id_cliente
              AND m.estado = 'ACTIVA' AND m.fecha_fin >= CAST(GETDATE() AS DATE)
       LEFT JOIN Planes p ON m.id_plan = p.id_plan
       WHERE c.id_cliente = @id`,
      { id: { type: sql.Int, value: req.user.id } }
    );
    if (!result.recordset.length) return res.status(404).json({ error: 'Cliente no encontrado.' });
    res.json(result.recordset[0]);
  } catch { res.status(500).json({ error: 'Error al obtener perfil.' }); }
});

// PUT /api/clientes/perfil
router.put('/perfil', authMiddleware, async (req, res) => {
  try {
    const { nombres, apellidos, telefono, fecha_nacimiento, genero } = req.body;
    await query(
      `UPDATE Clientes SET nombres=@n, apellidos=@a, telefono=@t,
              fecha_nacimiento=@fn, genero=@g WHERE id_cliente=@id`,
      {
        n:   { type: sql.VarChar(80),  value: nombres },
        a:   { type: sql.VarChar(80),  value: apellidos },
        t:   { type: sql.VarChar(20),  value: telefono || null },
        fn:  { type: sql.Date,         value: fecha_nacimiento ? new Date(fecha_nacimiento) : null },
        g:   { type: sql.Char(1),      value: genero || null },
        id:  { type: sql.Int,          value: req.user.id },
      }
    );
    res.json({ message: 'Perfil actualizado.' });
  } catch { res.status(500).json({ error: 'Error al actualizar perfil.' }); }
});

// GET /api/clientes/mis-clases
router.get('/mis-clases', authMiddleware, async (req, res) => {
  try {
    const result = await query(
      `SELECT r.id_reserva, r.fecha_clase, r.estado, r.asistio,
              cl.nombre AS clase, cl.hora_inicio, cl.duracion_min, cl.tipo,
              e.nombres + ' ' + e.apellidos AS entrenador
       FROM Reservas r
       INNER JOIN Clases cl ON r.id_clase = cl.id_clase
       LEFT JOIN Entrenadores e ON cl.id_entrenador = e.id_entrenador
       WHERE r.id_cliente = @id AND r.fecha_clase >= DATEADD(DAY,-30,CAST(GETDATE() AS DATE))
       ORDER BY r.fecha_clase DESC`,
      { id: { type: sql.Int, value: req.user.id } }
    );
    res.json(result.recordset);
  } catch { res.status(500).json({ error: 'Error al obtener clases.' }); }
});

// GET /api/clientes/asistencia
router.get('/asistencia', authMiddleware, async (req, res) => {
  try {
    const result = await query(
      `SELECT id_asistencia, fecha_entrada, fecha_salida, metodo_registro
       FROM Asistencia WHERE id_cliente = @id
       ORDER BY fecha_entrada DESC OFFSET 0 ROWS FETCH NEXT 30 ROWS ONLY`,
      { id: { type: sql.Int, value: req.user.id } }
    );
    res.json(result.recordset);
  } catch { res.status(500).json({ error: 'Error al obtener asistencia.' }); }
});

// GET /api/clientes — admin solo
router.get('/', authMiddleware, requireRole('admin','superadmin'), async (req, res) => {
  try {
    const { page = 1, limit = 20, search = '' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const result = await query(
      `SELECT c.id_cliente, c.nombres, c.apellidos, c.email, c.telefono,
              c.fecha_registro, c.activo, m.estado AS membresia, p.nombre AS plan
       FROM Clientes c
       LEFT JOIN Membresias m ON c.id_cliente = m.id_cliente
              AND m.estado = 'ACTIVA' AND m.fecha_fin >= CAST(GETDATE() AS DATE)
       LEFT JOIN Planes p ON m.id_plan = p.id_plan
       WHERE c.id_rol = 1 AND (c.nombres LIKE @s OR c.apellidos LIKE @s OR c.email LIKE @s)
       ORDER BY c.fecha_registro DESC
       OFFSET @off ROWS FETCH NEXT @lim ROWS ONLY`,
      {
        s:   { type: sql.VarChar(200), value: `%${search}%` },
        off: { type: sql.Int, value: offset },
        lim: { type: sql.Int, value: parseInt(limit) },
      }
    );
    res.json(result.recordset);
  } catch { res.status(500).json({ error: 'Error al obtener clientes.' }); }
});

module.exports = router;
