require('dotenv').config({ quiet: true });
const bcrypt = require('bcrypt');
const prisma = require('../src/config/database');
const { requiredString, emailValue, passwordValue } = require('../src/utils/http');
async function main() {
  const name = requiredString(process.env.ADMIN_NAME, 'ADMIN_NAME', 191);
  const email = emailValue(process.env.ADMIN_EMAIL);
  const password = passwordValue(process.env.ADMIN_PASSWORD);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== 'admin') throw new Error('Email sudah digunakan akun user. Gunakan email admin lain.');
    console.log('Admin sudah tersedia; password tidak diubah.');
    return;
  }
  await prisma.user.create({ data: { name, email, password: await bcrypt.hash(password, 12), role: 'admin' } });
  console.log('Akun admin berhasil dibuat.');
}
main().catch(err => { console.error(err.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
