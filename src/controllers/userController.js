const bcrypt = require('bcryptjs');
const pool   = require('../config/db');

const SAFE_COLS = 'id, name, email, role, phone, avatar_url, is_active, created_at, updated_at';

/** GET /api/users */
async function getUsers(req, res, next) {
  try {
    const { role, is_active, page = 1, limit = 20 } = req.query;
    const conditions = [];
    const params     = [];
    let   idx        = 1;

    if (role)      { conditions.push(`role = $${idx++}`);      params.push(role); }
    if (is_active !== undefined) {
      conditions.push(`is_active = $${idx++}`);
      params.push(is_active === 'true');
    }

    const where  = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (Math.max(1, parseInt(page)) - 1) * parseInt(limit);
    const total  = parseInt((await pool.query(`SELECT COUNT(*) FROM users ${where}`, params)).rows[0].count);

    const { rows } = await pool.query(
      `SELECT ${SAFE_COLS} FROM users ${where} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, parseInt(limit), offset]
    );
    res.json({ success: true, total, data: rows });
  } catch (err) { next(err); }
}

/** GET /api/users/:id */
async function getUser(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT ${SAFE_COLS} FROM users WHERE id = $1`, [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'User not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
}

/** PATCH /api/users/:id */
async function updateUser(req, res, next) {
  try {
    const { id } = req.params;
    if (req.user.role !== 'admin' && req.user.id !== id) {
      return res.status(403).json({ success: false, message: 'Forbidden.' });
    }

    const { name, phone, avatar_url, is_active, role } = req.body;
    const fields = [];
    const params = [];
    let   idx    = 1;

    if (name       !== undefined) { fields.push(`name = $${idx++}`);       params.push(name); }
    if (phone      !== undefined) { fields.push(`phone = $${idx++}`);      params.push(phone); }
    if (avatar_url !== undefined) { fields.push(`avatar_url = $${idx++}`); params.push(avatar_url); }
    // Admin-only fields
    if (req.user.role === 'admin') {
      if (is_active !== undefined) { fields.push(`is_active = $${idx++}`); params.push(is_active); }
      if (role      !== undefined) { fields.push(`role = $${idx++}`);      params.push(role); }
    }
    if (!fields.length) return res.status(400).json({ success: false, message: 'No fields to update.' });

    params.push(id);
    const { rows } = await pool.query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx} RETURNING ${SAFE_COLS}`, params
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
}

/** DELETE /api/users/:id — admin only */
async function deleteUser(req, res, next) {
  try {
    const { rowCount } = await pool.query('DELETE FROM users WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ success: false, message: 'User not found.' });
    res.json({ success: true, message: 'User deleted.' });
  } catch (err) { next(err); }
}

/** PATCH /api/users/:id/password */
async function changePassword(req, res, next) {
  try {
    const { id } = req.params;
    if (req.user.role !== 'admin' && req.user.id !== id) {
      return res.status(403).json({ success: false, message: 'Forbidden.' });
    }
    const { current_password, new_password } = req.body;
    const { rows } = await pool.query('SELECT password FROM users WHERE id = $1', [id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'User not found.' });

    if (req.user.role !== 'admin') {
      const match = await bcrypt.compare(current_password, rows[0].password);
      if (!match) return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }

    const hashed = await bcrypt.hash(new_password, 12);
    await pool.query('UPDATE users SET password = $1 WHERE id = $2', [hashed, id]);
    res.json({ success: true, message: 'Password updated.' });
  } catch (err) { next(err); }
}

module.exports = { getUsers, getUser, updateUser, deleteUser, changePassword };
