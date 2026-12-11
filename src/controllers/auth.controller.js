const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { publicUser } = require('../middleware/auth');
const { fail, ok, bodyObject, requiredString, emailValue, passwordValue } = require('../utils/http');
module.exports = (prisma, secret) => ({
  register: async (req, res) => {
    const body = bodyObject(req.body);
    if ('role' in body && body.role !== 'user') fail(400, 'Registrasi publik hanya untuk role user');
    const name = requiredString(body.name, 'name', 191);
    const email = emailValue(body.email);
    const password = passwordValue(body.password);
    if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) fail(409, 'Email sudah terdaftar');
    const user = await prisma.user.create({ data: { name, email, password: await bcrypt.hash(password, 12), role: 'user' }, select: publicUser });
    return ok(res, 201, 'Registrasi berhasil', user);
  },
  login: async (req, res) => {
    const body = bodyObject(req.body);
    const email = emailValue(body.email);
    if (typeof body.password !== 'string' || !body.password || Buffer.byteLength(body.password, 'utf8') > 72) fail(400, 'Password tidak valid');
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !await bcrypt.compare(body.password, user.password)) fail(401, 'Email atau password salah');
    if (!['admin','user'].includes(user.role)) fail(403, 'Role tidak diizinkan');
    const token = jwt.sign({ role: user.role }, secret, { algorithm: 'HS256', subject: String(user.id), issuer: 'sportapp-api', audience: 'sportapp-client', expiresIn: '24h' });
    const { password, ...safe } = user;
    return ok(res, 200, 'Login berhasil', { token, tokenType: 'Bearer', expiresIn: 86400, user: safe });
  },
  me: (req, res) => ok(res, 200, 'Profil pengguna', req.user),
});
