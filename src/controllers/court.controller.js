const { fail, ok, bodyObject, requiredString } = require('../utils/http');
function idValue(value) {
  const id = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(id) || id < 1 || id > 2147483647) fail(400, 'ID lapangan tidak valid');
  return id;
}
function courtData(input, partial = false) {
  const body = bodyObject(input);
  const data = {};
  const fields = { name: 191, sportType: 100, location: 191 };
  for (const [field, max] of Object.entries(fields)) {
    if (!partial || Object.hasOwn(body, field)) data[field] = requiredString(body[field], field, max);
  }
  if (!partial || Object.hasOwn(body, 'pricePerHour')) {
    if (!Number.isInteger(body.pricePerHour) || body.pricePerHour < 0 || body.pricePerHour > 2147483647) fail(400, 'pricePerHour harus bilangan bulat rupiah antara 0 dan 2147483647');
    data.pricePerHour = body.pricePerHour;
  }
  if (Object.hasOwn(body, 'description')) {
    if (body.description !== null && (typeof body.description !== 'string' || body.description.length > 2000)) fail(400, 'description harus berupa teks maksimal 2000 karakter atau null');
    data.description = body.description;
  }
  if (Object.hasOwn(body, 'isActive')) {
    if (typeof body.isActive !== 'boolean') fail(400, 'isActive harus berupa boolean');
    data.isActive = body.isActive;
  }
  for (const key of Object.keys(body)) if (![...Object.keys(fields), 'pricePerHour', 'description', 'isActive'].includes(key)) fail(400, `Field tidak dikenali: ${key}`);
  if (partial && !Object.keys(data).length) fail(400, 'Tidak ada field untuk diperbarui');
  return data;
}
module.exports = prisma => ({
  list: async (req, res) => ok(res, 200, 'Daftar lapangan', await prisma.court.findMany({ orderBy: { id: 'asc' } })),
  detail: async (req, res) => {
    const court = await prisma.court.findUnique({ where: { id: idValue(req.params.id) } });
    if (!court) fail(404, 'Lapangan tidak ditemukan');
    return ok(res, 200, 'Detail lapangan', court);
  },
  create: async (req, res) => ok(res, 201, 'Lapangan berhasil ditambahkan', await prisma.court.create({ data: courtData(req.body) })),
  update: async (req, res) => ok(res, 200, 'Lapangan berhasil diperbarui', await prisma.court.update({ where: { id: idValue(req.params.id) }, data: courtData(req.body, req.method === 'PATCH') })),
  remove: async (req, res) => {
    await prisma.court.delete({ where: { id: idValue(req.params.id) } });
    return ok(res, 200, 'Lapangan berhasil dihapus');
  },
});
