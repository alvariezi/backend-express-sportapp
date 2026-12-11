const jwt = require('jsonwebtoken');
const { fail } = require('../utils/http');
const publicUser = { id: true, name: true, email: true, role: true, createdAt: true };
function authenticate(prisma, secret) {
  return async (req, res, next) => {
    const match = /^Bearer ([^\s]+)$/i.exec(req.get('Authorization') || '');
    if (!match) fail(401, 'Bearer token diperlukan');
    let payload;
    try { payload = jwt.verify(match[1], secret, { algorithms: ['HS256'], issuer: 'sportapp-api', audience: 'sportapp-client' }); }
    catch { fail(401, 'Token tidak valid atau kedaluwarsa'); }
    const id = Number(payload.sub);
    if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) fail(401, 'Token tidak valid');
    const user = await prisma.user.findUnique({ where: { id }, select: publicUser });
    if (!user) fail(401, 'Akun tidak ditemukan');
    if (!['admin', 'user'].includes(user.role)) fail(403, 'Role tidak diizinkan');
    req.user = user;
    next();
  };
}
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) fail(403, 'Akses ditolak: role tidak diizinkan');
    next();
  };
}
module.exports = { authenticate, authorize, publicUser };
