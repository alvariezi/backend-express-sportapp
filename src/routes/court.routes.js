const express = require('express');
const controller = require('../controllers/court.controller');
const { authenticate, authorize } = require('../middleware/auth');
module.exports = (prisma, secret) => {
  const router = express.Router();
  const court = controller(prisma);
  router.use(authenticate(prisma, secret));
  router.get('/', court.list);
  router.get('/:id', court.detail);
  router.post('/', authorize('admin'), court.create);
  router.put('/:id', authorize('admin'), court.update);
  router.patch('/:id', authorize('admin'), court.update);
  router.delete('/:id', authorize('admin'), court.remove);
  return router;
};
