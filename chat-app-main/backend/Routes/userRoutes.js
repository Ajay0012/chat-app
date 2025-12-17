const express = require('express');
const router = express.Router();
const { 
  searchUsers, 
  getAllUsers, 
  updateStatus 
} = require('../controllers/userController');
const { protect } = require('../middleware/auth');

router.get('/search', protect, searchUsers);
router.get('/', protect, getAllUsers);
router.put('/status', protect, updateStatus);

module.exports = router;