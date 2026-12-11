class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new HttpError(status, message); };
const ok = (res, status, message, data) => res.status(status).json({ success: true, message, ...(data === undefined ? {} : { data }) });
function bodyObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Body harus berupa objek JSON');
  return body;
}
function requiredString(value, field, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail(400, `${field} wajib diisi (maksimal ${max} karakter)`);
  return value.trim();
}
function emailValue(value) {
  const email = requiredString(value, 'email', 191).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Format email tidak valid');
  return email;
}
function passwordValue(value) {
  if (typeof value !== 'string' || value.length < 8 || Buffer.byteLength(value, 'utf8') > 72) fail(400, 'Password minimal 8 karakter dan maksimal 72 byte');
  return value;
}
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) return res.status(err.status).json({ success: false, message: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ success: false, message: 'JSON tidak valid' });
  if (err.type === 'entity.too.large') return res.status(413).json({ success: false, message: 'Body terlalu besar' });
  if (err.code === 'P2002') return res.status(409).json({ success: false, message: 'Data sudah terdaftar' });
  if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Data tidak ditemukan' });
  console.error('API error:', err.code || err.name || 'Error');
  return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
}
module.exports = { fail, ok, bodyObject, requiredString, emailValue, passwordValue, errorHandler };
