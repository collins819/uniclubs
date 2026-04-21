const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const connectDB  = require('./config/db');
require('dotenv').config();

// ─── App ──────────────────────────────────────────────────
const app = express();

// ─── Connect Database ─────────────────────────────────────
connectDB();

// ─── Middleware ───────────────────────────────────────────
app.use(helmet());                           // Security headers
app.use(morgan('dev'));                       // Request logging
app.use(cors({
  origin: process.env.CLIENT_URL || '*',     // Set your frontend URL in .env
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json());                     // Parse JSON bodies
app.use(express.urlencoded({ extended: true }));

// ─── Routes ───────────────────────────────────────────────
app.use('/api/auth',  require('./routes/authRoutes'));
app.use('/api/clubs', require('./routes/clubRoutes'));

// ─── Health Check ─────────────────────────────────────────
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "UniClubs API is running 🚀"
  });
});

// ─── 404 Handler ──────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ─── Global Error Handler ─────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

// ─── Start Server ─────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🚀  UniClubs API running on http://localhost:${PORT}`);
  console.log(`📦  Environment: ${process.env.NODE_ENV || 'development'}\n`);
});

module.exports = app;
