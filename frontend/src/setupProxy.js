// Hanya untuk pengembangan lokal (npm start): teruskan panggilan API ke dua
// layanan backend yang berjalan di localhost — Explorer di 8787
// (backend/explorer_api.py), Kelas Lanjutan di 8788 (backend/lanjutan_api.py)
// dan akses Panduan Claude x Meta Ads di 8789 (backend/panduan_api.py).
// Di produksi nginx yang meneruskannya, jadi berkas ini tidak ikut build.
const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = (app) => {
  app.use(
    '/api/explorer',
    createProxyMiddleware({ target: 'http://localhost:8787', changeOrigin: false })
  );
  app.use(
    '/api/lanjutan',
    createProxyMiddleware({ target: 'http://localhost:8788', changeOrigin: false })
  );
  app.use(
    '/api/panduan',
    createProxyMiddleware({ target: 'http://localhost:8789', changeOrigin: false })
  );
};
