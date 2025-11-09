const dotenv = require('dotenv');
const runWcagAudit = require('../tools/wcag_audit');
dotenv.config();

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const { tenant_id, code_files } = req.body || {};
  if (!tenant_id || !Array.isArray(code_files)) {
    return res.status(400).json({ error: 'Invalid payload. Expected { tenant_id, code_files: [{path, content}] }' });
  }

  try {
    const result = await runWcagAudit({ tenant_id, code_files });
    res.status(200).json(result);
  } catch (err) {
    console.error('Audit error:', err);
    res.status(500).json({ error: 'Internal server error', details: err.message });
  }
};