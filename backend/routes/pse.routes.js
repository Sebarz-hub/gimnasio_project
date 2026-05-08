// ============================================================
//  routes/pse.routes.js — Bancos disponibles para PSE
// ============================================================

const router = require('express').Router();
const wompi  = require('../config/wompi');

// Cache de 1 hora para los bancos (no cambian seguido)
let cacheBancos   = null;
let cacheTimestamp = 0;
const CACHE_TTL   = 60 * 60 * 1000; // 1 hora

// GET /api/pse/bancos — público
router.get('/bancos', async (req, res) => {
  try {
    const now = Date.now();
    if (cacheBancos && (now - cacheTimestamp) < CACHE_TTL) {
      return res.json(cacheBancos);
    }

    const bancos   = await wompi.getBancosPSE();
    cacheBancos    = bancos;
    cacheTimestamp = now;

    return res.json(bancos);
  } catch (err) {
    console.error('[pse/bancos]', err.message);
    // Retornar lista hardcoded como fallback
    return res.json([
      { financial_institution_code: '1007', financial_institution_name: 'Bancolombia' },
      { financial_institution_code: '1006', financial_institution_name: 'Banco de Bogotá' },
      { financial_institution_code: '1009', financial_institution_name: 'Citibank' },
      { financial_institution_code: '1023', financial_institution_name: 'Banco de Occidente' },
      { financial_institution_code: '1022', financial_institution_name: 'Banco Caja Social' },
      { financial_institution_code: '1019', financial_institution_name: 'BBVA' },
      { financial_institution_code: '1032', financial_institution_name: 'Davivienda' },
      { financial_institution_code: '1040', financial_institution_name: 'Banco Agrario' },
      { financial_institution_code: '1063', financial_institution_name: 'Banco Falabella' },
    ]);
  }
});

module.exports = router;
