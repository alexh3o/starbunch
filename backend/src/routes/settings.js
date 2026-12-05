const express = require('express');
const { getLocalAddresses, setLocalAddresses } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// GET /api/settings/local-addresses - Lire la liste des adresses considérées comme locales
router.get('/local-addresses', (req, res) => {
  res.json({ local_addresses: getLocalAddresses() });
});

// PUT /api/settings/local-addresses - Mettre à jour la liste des adresses locales (admin uniquement)
router.put('/local-addresses', requireAdmin, (req, res) => {
  const updated = setLocalAddresses(req.body?.local_addresses);
  if (updated === null) {
    return res.status(400).json({
      error: 'Liste d’adresses locales invalide (maximum 50 entrées, 255 caractères par entrée).'
    });
  }
  return res.json({ local_addresses: updated });
});

module.exports = router;
