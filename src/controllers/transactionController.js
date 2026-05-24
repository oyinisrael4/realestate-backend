const pool = require('../config/db');

/** GET /api/transactions */
async function getTransactions(req, res, next) {
  try {
    const { status, type, property_id, agent_id, page = 1, limit = 20 } = req.query;
    const conditions = [];
    const params     = [];
    let   idx        = 1;

    // Agents only see their own transactions
    if (req.user.role === 'agent') {
      conditions.push(`t.agent_id = $${idx++}`);
      params.push(req.user.id);
    } else if (agent_id) {
      conditions.push(`t.agent_id = $${idx++}`);
      params.push(agent_id);
    }

    if (status)      { conditions.push(`t.status = $${idx++}`);      params.push(status); }
    if (type)        { conditions.push(`t.type = $${idx++}`);        params.push(type); }
    if (property_id) { conditions.push(`t.property_id = $${idx++}`); params.push(property_id); }

    const where  = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (Math.max(1, parseInt(page)) - 1) * parseInt(limit);
    const total  = parseInt((await pool.query(
      `SELECT COUNT(*) FROM transactions t ${where}`, params
    )).rows[0].count);

    const { rows } = await pool.query(
      `SELECT t.*, p.title AS property_title, p.address AS property_address,
              u.name AS agent_name
       FROM transactions t
       LEFT JOIN properties p ON t.property_id = p.id
       LEFT JOIN users u ON t.agent_id = u.id
       ${where}
       ORDER BY t.transaction_date DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, parseInt(limit), offset]
    );
    res.json({ success: true, total, data: rows });
  } catch (err) { next(err); }
}

/** GET /api/transactions/:id */
async function getTransaction(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT t.*, p.title AS property_title, u.name AS agent_name
       FROM transactions t
       LEFT JOIN properties p ON t.property_id = p.id
       LEFT JOIN users u ON t.agent_id = u.id
       WHERE t.id = $1`, [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Transaction not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
}

/** POST /api/transactions */
async function createTransaction(req, res, next) {
  try {
    const { property_id, buyer_name, buyer_email, buyer_phone, type, amount, currency, notes, transaction_date } = req.body;
    const { rows } = await pool.query(
      `INSERT INTO transactions
         (property_id, agent_id, buyer_name, buyer_email, buyer_phone, type, amount, currency, notes, transaction_date)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [property_id, req.user.id, buyer_name, buyer_email, buyer_phone,
       type || 'sale', amount, currency || 'NGN', notes,
       transaction_date || new Date()]
    );

    // Auto-update property status
    const statusMap = { sale: 'sold', rent: 'rented', shortlet: 'rented' };
    if (statusMap[rows[0].type]) {
      await pool.query('UPDATE properties SET status = $1 WHERE id = $2', [statusMap[rows[0].type], property_id]);
    }

    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
}

/** PATCH /api/transactions/:id */
async function updateTransaction(req, res, next) {
  try {
    const allowed = ['status','amount','notes','transaction_date'];
    const fields  = [];
    const params  = [];
    let   idx     = 1;

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        fields.push(`${key} = $${idx++}`);
        params.push(req.body[key]);
      }
    }
    if (!fields.length) return res.status(400).json({ success: false, message: 'No fields to update.' });

    params.push(req.params.id);
    const { rows } = await pool.query(
      `UPDATE transactions SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`, params
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Transaction not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
}

/** DELETE /api/transactions/:id — admin only */
async function deleteTransaction(req, res, next) {
  try {
    const { rowCount } = await pool.query('DELETE FROM transactions WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ success: false, message: 'Transaction not found.' });
    res.json({ success: true, message: 'Transaction deleted.' });
  } catch (err) { next(err); }
}

module.exports = { getTransactions, getTransaction, createTransaction, updateTransaction, deleteTransaction };
