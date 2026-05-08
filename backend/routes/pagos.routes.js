// routes/pagos.routes.js
const router = require('express').Router();
const { iniciarPago, webhook, getEstadoPago, getHistorial } = require('../controllers/pagos.controller');
const { authMiddleware } = require('../middleware/auth.middleware');

router.post('/webhook',             webhook);                        // público (Wompi)
router.post('/iniciar',             authMiddleware, iniciarPago);
router.get ('/estado/:referencia',  authMiddleware, getEstadoPago);
router.get ('/historial',           authMiddleware, getHistorial);

module.exports = router;
