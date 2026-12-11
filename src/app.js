require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');
const { errorHandler, ok } = require('./utils/http');
const authRoutes = require('./routes/auth.routes');
const courtRoutes = require('./routes/court.routes');
function createApp({ prisma, secret }) {
  if (typeof secret !== 'string' || secret.length < 32 || secret.startsWith('GANTI_')) throw new Error('JWT_SECRET harus acak dan minimal 32 karakter');
  const app = express();
  app.disable('x-powered-by');
  app.use(cors()); // Untuk praktikum lokal; batasi origin pada deployment publik.
  app.use(express.json({ limit: '100kb' }));
  app.get('/api', (req, res) => ok(res, 200, 'Backend API berhasil dijalankan'));
  app.get('/api/openapi.json', (req, res) => res.json(require('../docs/openapi.json')));
  app.get('/api/docs', (req, res) => res.type('html').send(`<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SportApp API</title><link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui.css"></head><body><div id="swagger-ui"></div><script src="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui-bundle.js"></script><script>window.onload=()=>{SwaggerUIBundle({url:'/api/openapi.json',dom_id:'#swagger-ui',persistAuthorization:false,validatorUrl:null})}</script></body></html>`));
  app.use('/api/auth', authRoutes(prisma, secret));
  app.use('/api/lapangan', courtRoutes(prisma, secret));
  app.use((req, res) => res.status(404).json({ success: false, message: 'Endpoint tidak ditemukan' }));
  app.use(errorHandler);
  return app;
}
async function start() {
  const prisma = require('./config/database');
  try {
    const app = createApp({ prisma, secret: process.env.JWT_SECRET });
    await prisma.$connect();
    const port = process.env.PORT || 3000;
    const server = app.listen(port, '0.0.0.0', () => console.log(`Server berjalan di port ${port}`));
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close(async () => { await prisma.$disconnect(); process.exit(0); }));
  } catch (err) {
    console.error('Gagal memulai server:', err.message);
    await prisma.$disconnect();
    process.exitCode = 1;
  }
}
if (require.main === module) start();
module.exports = { createApp };
