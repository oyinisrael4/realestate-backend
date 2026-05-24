const router = require('express').Router();
const { body } = require('express-validator');
const ctrl   = require('../controllers/transactionController');
const { authenticate, requireAgent, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');

router.get('/',     authenticate, requireAgent, ctrl.getTransactions);
router.get('/:id',  authenticate, requireAgent, ctrl.getTransaction);
router.post('/', authenticate, requireAgent, [
  body('property_id').isUUID().withMessage('Valid property_id required.'),
  body('buyer_name').notEmpty().withMessage('Buyer name is required.'),
  body('buyer_email').isEmail().withMessage('Valid buyer email required.'),
  body('amount').isNumeric().withMessage('Amount must be a number.'),
], validate, ctrl.createTransaction);
router.patch('/:id',  authenticate, requireAgent, ctrl.updateTransaction);
router.delete('/:id', authenticate, requireAdmin, ctrl.deleteTransaction);

module.exports = router;
