const pool = require('../config/db');

/** GET /api/properties — list with filters */
async function getProperties(req, res, next) {
  try {
    const {
      type, status, city, state, min_price, max_price,
      bedrooms, is_featured, search,
      page = 1, limit = 12, sort = 'created_at', order = 'DESC',
    } = req.query;

    const conditions = [];
    const params     = [];
    let   idx        = 1;

    if (type)        { conditions.push(`p.type = $${idx++}`);        params.push(type); }
    if (status)      { conditions.push(`p.status = $${idx++}`);      params.push(status); }
    if (city)        { conditions.push(`p.city ILIKE $${idx++}`);    params.push(`%${city}%`); }
    if (state)       { conditions.push(`p.state ILIKE $${idx++}`);   params.push(`%${state}%`); }
    if (min_price)   { conditions.push(`p.price >= $${idx++}`);      params.push(min_price); }
    if (max_price)   { conditions.push(`p.price <= $${idx++}`);      params.push(max_price); }
    if (bedrooms)    { conditions.push(`p.bedrooms = $${idx++}`);    params.push(bedrooms); }
    if (is_featured) { conditions.push(`p.is_featured = $${idx++}`); params.push(is_featured === 'true'); }
    if (search) {
      conditions.push(`(p.title ILIKE $${idx} OR p.description ILIKE $${idx} OR p.address ILIKE $${idx})`);
      params.push(`%${search}%`); idx++;
    }

    const where   = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const allowed = ['created_at','price','bedrooms','views','title'];
    const safeSort  = allowed.includes(sort) ? sort : 'created_at';
    const safeOrder = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const offset  = (Math.max(1, parseInt(page)) - 1) * parseInt(limit);

    const countRes = await pool.query(
      `SELECT COUNT(*) FROM properties p ${where}`, params
    );
    const total = parseInt(countRes.rows[0].count);

    const { rows } = await pool.query(
      `SELECT p.*, u.name AS agent_name, u.phone AS agent_phone, u.email AS agent_email,
              (SELECT url FROM property_images WHERE property_id = p.id AND is_cover = TRUE LIMIT 1) AS cover_image,
              (SELECT COUNT(*) FROM property_images WHERE property_id = p.id) AS image_count
       FROM properties p
       LEFT JOIN users u ON p.agent_id = u.id
       ${where}
       ORDER BY p.${safeSort} ${safeOrder}
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, parseInt(limit), offset]
    );

    res.json({
      success: true,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      data: rows,
    });
  } catch (err) { next(err); }
}

/** GET /api/properties/:id */
async function getProperty(req, res, next) {
  try {
    const { id } = req.params;

    const { rows } = await pool.query(
      `SELECT p.*, u.name AS agent_name, u.phone AS agent_phone, u.email AS agent_email, u.avatar_url AS agent_avatar
       FROM properties p
       LEFT JOIN users u ON p.agent_id = u.id
       WHERE p.id = $1`,
      [id]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Property not found.' });
    }

    const images = await pool.query(
      'SELECT * FROM property_images WHERE property_id = $1 ORDER BY sort_order, created_at',
      [id]
    );

    // Increment view count (fire-and-forget)
    pool.query('UPDATE properties SET views = views + 1 WHERE id = $1', [id]).catch(() => {});

    res.json({ success: true, data: { ...rows[0], images: images.rows } });
  } catch (err) { next(err); }
}

/** POST /api/properties */
async function createProperty(req, res, next) {
  try {
    const {
      title, description, type, status, price, currency,
      bedrooms, bathrooms, toilets, size_sqm,
      address, city, state, country, latitude, longitude,
      features, is_featured,
    } = req.body;

    const { rows } = await pool.query(
      `INSERT INTO properties
         (agent_id, title, description, type, status, price, currency,
          bedrooms, bathrooms, toilets, size_sqm,
          address, city, state, country, latitude, longitude,
          features, is_featured)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       RETURNING *`,
      [
        req.user.id, title, description, type || 'sale', status || 'available',
        price, currency || 'NGN', bedrooms, bathrooms, toilets, size_sqm,
        address, city, state, country || 'Nigeria', latitude, longitude,
        features, is_featured || false,
      ]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
}

/** PATCH /api/properties/:id */
async function updateProperty(req, res, next) {
  try {
    const { id } = req.params;

    // Only admin or the owning agent can update
    const check = await pool.query('SELECT agent_id FROM properties WHERE id = $1', [id]);
    if (!check.rows.length) return res.status(404).json({ success: false, message: 'Property not found.' });
    if (req.user.role !== 'admin' && check.rows[0].agent_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Forbidden.' });
    }

    const fields  = [];
    const params  = [];
    let   idx     = 1;
    const allowed = [
      'title','description','type','status','price','currency',
      'bedrooms','bathrooms','toilets','size_sqm',
      'address','city','state','country','latitude','longitude',
      'features','is_featured',
    ];

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        fields.push(`${key} = $${idx++}`);
        params.push(req.body[key]);
      }
    }
    if (!fields.length) return res.status(400).json({ success: false, message: 'No fields to update.' });

    params.push(id);
    const { rows } = await pool.query(
      `UPDATE properties SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
      params
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
}

/** DELETE /api/properties/:id */
async function deleteProperty(req, res, next) {
  try {
    const { id } = req.params;
    const { rowCount } = await pool.query('DELETE FROM properties WHERE id = $1', [id]);
    if (!rowCount) return res.status(404).json({ success: false, message: 'Property not found.' });
    res.json({ success: true, message: 'Property deleted.' });
  } catch (err) { next(err); }
}

/** POST /api/properties/:id/images */
async function addPropertyImage(req, res, next) {
  try {
    const { id } = req.params;
    const { alt_text, is_cover, sort_order } = req.body;

    if (!req.file) return res.status(400).json({ success: false, message: 'No image uploaded.' });

    const url = `/uploads/${req.file.filename}`;

    if (is_cover === 'true' || is_cover === true) {
      await pool.query('UPDATE property_images SET is_cover = FALSE WHERE property_id = $1', [id]);
    }

    const { rows } = await pool.query(
      `INSERT INTO property_images (property_id, url, alt_text, is_cover, sort_order)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [id, url, alt_text, is_cover === 'true', sort_order || 0]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
}

module.exports = {
  getProperties, getProperty,
  createProperty, updateProperty, deleteProperty,
  addPropertyImage,
};
