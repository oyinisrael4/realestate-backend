const router = require('express').Router();
const ctrl   = require('../controllers/userController');
const { authenticate, requireAdmin } = require('../middleware/auth');

router.get('/',          authenticate, requireAdmin, ctrl.getUsers);
router.get('/:id',       authenticate, ctrl.getUser);
router.patch('/:id',     authenticate, ctrl.updateUser);
router.delete('/:id',    authenticate, requireAdmin, ctrl.deleteUser);
router.patch('/:id/password', authenticate, ctrl.changePassword);

module.exports = router;
