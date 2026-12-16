const express = require('express');
const rateLimit = require('express-rate-limit');
const { createRecovery } = require('../services/passwordRecovery');
const recovery = createRecovery();
const router = express.Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Demasiados intentos. Inténtalo de nuevo en 15 minutos.' } });
router.use(limiter);
const email = value => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
router.post('/:step', async (req, res) => {
  const { correo, codigo, token, clave_nueva, clave_confirmacion } = req.body;
  const step = req.params.step;
  res.set('Cache-Control', 'no-store');
  if (!['request', 'verify', 'reset'].includes(step)) return res.status(404).json({ error: 'Ruta no encontrada' });
  if (!email(correo)) return res.status(400).json({ error: 'Introduce un correo válido.' });
  const normalized = correo.trim().toLowerCase();
  if (step === 'verify' && (typeof codigo !== 'string' || !/^\d{6}$/.test(codigo))) return res.status(400).json({ error: 'Introduce el código de seis dígitos.' });
  if (step === 'reset' && (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token) || typeof clave_nueva !== 'string' || clave_nueva.length < 8 || clave_nueva.length > 72 || clave_nueva !== clave_confirmacion)) return res.status(400).json({ error: 'Confirma la nueva contraseña de 8 a 72 caracteres.' });
  try {
    if (step === 'request') return res.status(202).json(await recovery.request(normalized));
    if (step === 'verify') return res.json(recovery.verify(normalized, codigo));
    return res.json(await recovery.reset(normalized, token, clave_nueva));
  } catch (err) { return res.status(err.status || 500).json({ error: err.status ? err.message : 'No se pudo completar la recuperación. Inténtalo de nuevo.' }); }
});
module.exports = router;
