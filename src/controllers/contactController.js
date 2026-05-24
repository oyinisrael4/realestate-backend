const pool   = require('../config/db');
const { sendContactNotification } = require('../utils/mailer');

/** POST /api/contact */
async function submitContact(req, res, next) {
  try {
    const { name, email, phone, subject, message, property_id } = req.body;

    const { rows } = await pool.query(
      `INSERT INTO contact_submissions (name, email, phone, subject, message, property_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [name, email, phone || null, subject || null, message, property_id || null]
    );

    // Send email notification (non-blocking)
    sendContactNotification(rows[0]).catch(err =>
      console.error('Email notification failed:', err.message)
    );

    res.status(201).json({
      success: true,
      message: 'Thank you for reaching out! We will get back to you shortly.',
      data: { id: rows[0].id, created_at: rows[0].created_at },
    });
  } catch (err) { next(err); }
}

/** GET /api/contact — admin only */
async function getSubmissions(req, res, next) {
  try {
    const { is_read, page = 1, limit = 20 } = req.query;
    const conditions = [];
    const params     = [];
    let   idx        = 1;

    if (is_read !== undefined) {
      conditions.push(`is_read = $${idx++}`);
      params.push(is_read === 'true');
    }

    const where  = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (Math.max(1, parseInt(page)) - 1) * parseInt(limit);
    const total  = parseInt((await pool.query(
      `SELECT COUNT(*) FROM contact_submissions ${where}`, params
    )).rows[0].count);

    const { rows } = await pool.query(
      `SELECT cs.*, p.title AS property_title
       FROM contact_submissions cs
       LEFT JOIN properties p ON cs.property_id = p.id
       ${where}
       ORDER BY cs.created_at DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, parseInt(limit), offset]
    );

    res.json({ success: true, total, unread: rows.filter(r => !r.is_read).length, data: rows });
  } catch (err) { next(err); }
}

/** PATCH /api/contact/:id/read — admin only */
async function markRead(req, res, next) {
  try {
    const { rows } = await pool.query(
      'UPDATE contact_submissions SET is_read = TRUE WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Submission not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
}

module.exports = { submitContact, getSubmissions, markRead };
