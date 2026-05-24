const router  = require('express').Router();
const multer  = require('multer');
const path    = require('path');
const { body } = require('express-validator');
const ctrl    = require('../controllers/propertyController');
const { authenticate, requireAgent, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');

// Multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, process.env.UPLOAD_PATH || 'uploads'),
  filename:    (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed.'));
  },
});

const propertyValidation = [
  body('title').trim().notEmpty().withMessage('Title is required.'),
  body('price').isNumeric().withMessage('Price must be a number.'),
  body('address').trim().notEmpty().withMessage('Address is required.'),
  body('city').trim().notEmpty().withMessage('City is required.'),
  body('state').trim().notEmpty().withMessage('State is required.'),
  body('type').optional().isIn(['sale','rent','shortlet']),
  body('status').optional().isIn(['available','sold','rented','off_market']),
];

// Public routes
router.get('/',    ctrl.getProperties);
router.get('/:id', ctrl.getProperty);

// Protected routes
router.post('/', authenticate, requireAgent, propertyValidation, validate, ctrl.createProperty);
router.patch('/:id', authenticate, requireAgent, ctrl.updateProperty);
router.delete('/:id', authenticate, requireAdmin, ctrl.deleteProperty);
router.post('/:id/images', authenticate, requireAgent, upload.single('image'), ctrl.addPropertyImage);

module.exports = router;
