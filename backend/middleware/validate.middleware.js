// ============================================================
//  middleware/validate.middleware.js
//  Validación de entradas con Joi
// ============================================================

const Joi = require('joi');

// ── Schemas ───────────────────────────────────────────────────
const schemas = {

  register: Joi.object({
    nombres:        Joi.string().min(2).max(80).trim().required()
                      .messages({ 'string.min': 'El nombre debe tener al menos 2 caracteres', 'any.required': 'El nombre es requerido' }),
    apellidos:      Joi.string().min(2).max(80).trim().required()
                      .messages({ 'any.required': 'Los apellidos son requeridos' }),
    email:          Joi.string().email().max(150).lowercase().trim().required()
                      .messages({ 'string.email': 'Email inválido', 'any.required': 'El email es requerido' }),
    telefono:       Joi.string().max(20).allow('', null).optional(),
    documento:      Joi.string().max(20).allow('', null).optional(),
    tipo_documento: Joi.string().valid('CC','CE','NIT','PAS').default('CC'),
    contrasena:     Joi.string().min(8).max(100).required()
                      .messages({ 'string.min': 'La contraseña debe tener al menos 8 caracteres', 'any.required': 'La contraseña es requerida' }),
  }),

  login: Joi.object({
    email:      Joi.string().email().required().messages({ 'any.required': 'El email es requerido' }),
    contrasena: Joi.string().required().messages({ 'any.required': 'La contraseña es requerida' }),
  }),

  forgotPassword: Joi.object({
    email: Joi.string().email().required().messages({ 'string.email': 'Email inválido' }),
  }),

  resetPassword: Joi.object({
    token:      Joi.string().uuid().required(),
    contrasena: Joi.string().min(8).max(100).required()
                   .messages({ 'string.min': 'Mínimo 8 caracteres' }),
  }),

  iniciarPago: Joi.object({
    id_plan:     Joi.number().integer().positive().required()
                    .messages({ 'any.required': 'El plan es requerido' }),
    metodo_pago: Joi.string().valid('BANCOLOMBIA_TRANSFER','PSE','NEQUI').required()
                    .messages({ 'any.only': 'Método inválido. Use: BANCOLOMBIA_TRANSFER, PSE o NEQUI' }),
    telefono:    Joi.string().max(20).allow('',null).optional(),
  }),

  reservarClase: Joi.object({
    fecha_clase: Joi.string()
                    .pattern(/^\d{4}-\d{2}-\d{2}$/)
                    .required()
                    .messages({
                      'string.pattern.base': 'La fecha debe tener formato YYYY-MM-DD',
                      'any.required':        'La fecha de clase es requerida',
                    }),
  }),

  updatePerfil: Joi.object({
    nombres:          Joi.string().min(2).max(80).trim().required(),
    apellidos:        Joi.string().min(2).max(80).trim().required(),
    telefono:         Joi.string().max(20).allow('',null).optional(),
    fecha_nacimiento: Joi.date().max('now').allow(null).optional(),
    genero:           Joi.string().valid('M','F','O').allow(null).optional(),
  }),

  crearPlan: Joi.object({
    nombre:             Joi.string().min(2).max(60).required(),
    descripcion:        Joi.string().max(500).allow('').optional(),
    precio_mensual:     Joi.number().positive().required(),
    precio_anual:       Joi.number().positive().allow(null).optional(),
    duracion_dias:      Joi.number().integer().min(1).default(30),
    max_clases_mes:     Joi.number().integer().min(1).allow(null).optional(),
    acceso_clases:      Joi.boolean().default(true),
    acceso_sauna:       Joi.boolean().default(false),
    entrenador_personal:Joi.boolean().default(false),
    color_badge:        Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/).default('#e8ff00'),
    destacado:          Joi.boolean().default(false),
  }),
};

// ── Middleware factory ────────────────────────────────────────
function validate(schemaName) {
  return (req, res, next) => {
    const schema = schemas[schemaName];
    if (!schema) {
      console.warn(`[validate] Schema '${schemaName}' no encontrado`);
      return next();
    }

    const { error, value } = schema.validate(req.body, {
      abortEarly:     false,   // mostrar todos los errores juntos
      stripUnknown:   true,    // remover campos no declarados
      convert:        true,
    });

    if (error) {
      const errores = error.details.map(d => d.message);
      return res.status(400).json({
        error:   'Datos inválidos',
        errores,
      });
    }

    req.body = value; // reemplazar con datos saneados
    next();
  };
}

module.exports = { validate, schemas };
