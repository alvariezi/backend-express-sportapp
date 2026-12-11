const express = require('express');
const controller = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth');
module.exports = (prisma, secret) => {
  const router = express.Router();
  const auth = controller(prisma, secret);
  router.post('/register', auth.register);
  router.post('/login', auth.login);
  router.get('/me', authenticate(prisma, secret), auth.me);
  return router;
};
