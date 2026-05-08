// ============================================================
//  middleware/error.middleware.js — Manejo centralizado de errores
// ============================================================

// ── Clases de error personalizadas ───────────────────────────
class AppError extends Error {
  constructor(message, statusCode = 500, code = null) {
    super(message);
    this.statusCode = statusCode;
    this.code       = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

class NotFoundError extends AppError {
  constructor(resource = 'Recurso') {
    super(`${resource} no encontrado.`, 404, 'NOT_FOUND');
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'No autorizado.') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Acceso denegado.') {
    super(message, 403, 'FORBIDDEN');
  }
}

class ValidationError extends AppError {
  constructor(message, errores = []) {
    super(message, 400, 'VALIDATION_ERROR');
    this.errores = errores;
  }
}

class ConflictError extends AppError {
  constructor(message) {
    super(message, 409, 'CONFLICT');
  }
}

// ── Middleware de error global ─────────────────────────────────
function errorHandler(err, req, res, next) {
  // Log del error
  if (!err.isOperational) {
    console.error('[ERROR NO OPERACIONAL]', {
      message: err.message,
      stack:   err.stack,
      url:     req.url,
      method:  req.method,
      body:    req.body,
    });
  }

  const isDev  = process.env.NODE_ENV !== 'production';
  const status = err.statusCode || err.status || 500;

  const response = {
    error:  err.isOperational ? err.message : 'Error interno del servidor.',
    code:   err.code          || 'INTERNAL_ERROR',
    ...(err.errores && { errores: err.errores }),
    ...(isDev && !err.isOperational && { stack: err.stack }),
  };

  // Errores específicos de mssql
  if (err.code === 'EREQUEST' || err.code === 'ECONNREFUSED') {
    response.error = 'Error de base de datos. Intente más tarde.';
    return res.status(503).json(response);
  }

  // Timeout
  if (err.code === 'ETIMEDOUT') {
    response.error = 'Tiempo de espera agotado.';
    return res.status(504).json(response);
  }

  return res.status(status).json(response);
}

// ── Capturar rutas no encontradas ─────────────────────────────
function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Endpoint '${req.method} ${req.url}' no existe.`,
    code:  'NOT_FOUND',
  });
}

// ── Wrapper async para evitar try/catch repetitivo ────────────
function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

module.exports = {
  AppError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  ValidationError,
  ConflictError,
  errorHandler,
  notFoundHandler,
  asyncHandler,
};
