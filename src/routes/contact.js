const router = require('express').Router();
const { body } = require('express-validator');
const ctrl   = require('../controllers/contactController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');

router.post('/', [
  body('name').trim().notEmpty().withMessage('Name is required.'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
  body('message').trim().isLength({ min: 10 }).withMessage('Message must be at least 10 characters.'),
], validate, ctrl.submitContact);

router.get('/',        authenticate, requireAdmin, ctrl.getSubmissions);
router.patch('/:id/read', authenticate, requireAdmin, ctrl.markRead);

module.exports = router;
