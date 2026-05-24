require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');

const app = express();

// ─── Middleware ───────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded images as static files
app.use('/uploads', express.static(path.join(__dirname, '..', process.env.UPLOAD_PATH || 'uploads')));

// ─── Routes ──────────────────────────────────────────
app.use('/api/auth',         require('./routes/auth'));
app.use('/api/properties',   require('./routes/properties'));
app.use('/api/users',        require('./routes/users'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/contact',      require('./routes/contact'));

// ─── Health check ────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Real Estate API is running' });
});

// ─── 404 handler ─────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.path} not found.` });
});

// ─── Global error handler ────────────────────────────
app.use(require('./middleware/errorHandler').errorHandler);

// ─── Start server ────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🏠 Real Estate API running on port ${PORT}`);
  console.log(`📦 Environment: ${process.env.NODE_ENV || 'development'}`);
});
