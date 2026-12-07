const express = require('express');
const { getLocalAddresses, setLocalAddresses } = require('../db');
const { requireAuth, requireAdmin, SESSION_COOKIE } = require('../middleware/auth');
const { exportGlobalBackupZip, importGlobalBackupZip } = require('../services/globalBackup');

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

// GET /api/settings/backup/export - Exporter une sauvegarde complète au format ZIP (admin uniquement)
router.get('/backup/export', requireAdmin, (req, res) => {
  try {
    const zipBuffer = exportGlobalBackupZip();
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="starbunch-backup-${dateStamp}.zip"`);
    return res.send(zipBuffer);
  } catch (err) {
    console.error('[Backup Export Error]', err);
    return res.status(500).json({ error: 'Erreur lors de la génération de la sauvegarde.' });
  }
});

// POST /api/settings/backup/import - Restaurer une sauvegarde complète depuis un ZIP (admin uniquement)
router.post(
  '/backup/import',
  requireAdmin,
  express.raw({ type: () => true, limit: '250mb' }),
  (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'Aucun fichier ZIP fourni.' });
    }

    try {
      const result = importGlobalBackupZip(req.body, {
        currentAdminUsername: req.user?.username || null,
        currentSessionToken: req.cookies?.[SESSION_COOKIE] || null
      });
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err.message || 'Impossible de restaurer la sauvegarde.' });
    }
  }
);

module.exports = router;
