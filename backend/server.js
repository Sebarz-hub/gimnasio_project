// ============================================================
//  SISTEMA WEB GIMNASIO — server.js
//  Punto de entrada principal del servidor Express
// ============================================================

require('dotenv').config();
const express    = require('express');
const helmet     = require('helmet');
const cors       = require('cors');
const morgan     = require('morgan');
const rateLimit  = require('express-rate-limit');
const path       = require('path');

const { connectDB } = require('./config/database');

// Rutas
const authRoutes       = require('./routes/auth.routes');
const clientesRoutes   = require('./routes/clientes.routes');
const planesRoutes     = require('./routes/planes.routes');
const pagosRoutes      = require('./routes/pagos.routes');
const clasesRoutes     = require('./routes/clases.routes');
const entrenadoresRoutes = require('./routes/entrenadores.routes');
const adminRoutes      = require('./routes/admin.routes');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Seguridad ────────────────────────────────────────────────
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc:  ["'self'", "https://checkout.wompi.co"],
      frameSrc:   ["https://checkout.wompi.co"],
    },
  },
}));

// ── CORS ─────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5500',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

// ── Rate Limiting ─────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes, intente más tarde.' },
});
app.use('/api/', limiter);

// Límite más estricto para autenticación
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Demasiados intentos de acceso, espere 15 minutos.' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// ── Body Parsing ──────────────────────────────────────────────
// Webhook de Wompi necesita el body RAW para verificar firma
app.use('/api/pagos/webhook', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// ── Logging ───────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// ── Archivos estáticos ────────────────────────────────────────
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── Rutas API ─────────────────────────────────────────────────
app.use('/api/auth',        authRoutes);
app.use('/api/clientes',    clientesRoutes);
app.use('/api/planes',      planesRoutes);
app.use('/api/pagos',       pagosRoutes);
app.use('/api/clases',      clasesRoutes);
app.use('/api/entrenadores', entrenadoresRoutes);
app.use('/api/admin',       adminRoutes);

// ── Health check ──────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), env: process.env.NODE_ENV });
});

// ── 404 ───────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint no encontrado.' });
});

// ── Error handler global ──────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  const status = err.status || 500;
  res.status(status).json({
    error: process.env.NODE_ENV === 'production' ? 'Error interno del servidor' : err.message,
  });
});

// ── Iniciar servidor ──────────────────────────────────────────
connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`\n🏋️  Gimnasio API corriendo en http://localhost:${PORT}`);
      console.log(`📦  Entorno: ${process.env.NODE_ENV}`);
      console.log(`🗄️   Base de datos: ${process.env.DB_NAME}\n`);
    });
  })
  .catch((err) => {
    console.error('❌ No se pudo conectar a la base de datos:', err.message);
    process.exit(1);
  });

module.exports = app;
