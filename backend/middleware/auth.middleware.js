// ============================================================
//  middleware/auth.middleware.js — Verificación JWT
// ============================================================

const jwt = require('jsonwebtoken');

// Set en memoria para tokens invalidados (en producción usar Redis)
const blacklist = new Set();

function authMiddleware(req, res, next) {
  const header = req.headers['authorization'];
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token de acceso requerido.' });
  }

  const token = header.split(' ')[1];

  if (blacklist.has(token)) {
    return res.status(401).json({ error: 'Sesión expirada. Inicie sesión nuevamente.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user  = decoded;
    req.token = token;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expirado.' });
    }
    return res.status(401).json({ error: 'Token inválido.' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'No autenticado.' });
    if (!roles.includes(req.user.rol)) {
      return res.status(403).json({ error: 'No tiene permisos para esta acción.' });
    }
    next();
  };
}

function invalidateToken(token) {
  blacklist.add(token);
}

module.exports = { authMiddleware, requireRole, invalidateToken };
