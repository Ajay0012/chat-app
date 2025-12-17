const express = require('express');
const router = express.Router();
const { 
  accessChat, 
  fetchChats, 
  createGroupChat, 
  renameGroup, 
  addToGroup, 
  removeFromGroup,
  sendMessage,
  allMessages,
  editMessage,
  deleteMessage
} = require('../controllers/chatController');
const { protect } = require('../middleware/auth');

router.route('/')
  .post(protect, accessChat)
  .get(protect, fetchChats);

router.route('/group')
  .post(protect, createGroupChat)
  .put(protect, renameGroup);

router.route('/group/add').put(protect, addToGroup);
router.route('/group/remove').put(protect, removeFromGroup);

router.route('/message')
  .post(protect, sendMessage);

router.route('/message/:messageId')
  .put(protect, editMessage)
  .delete(protect, deleteMessage);

router.get('/:chatId/messages', protect, allMessages);

module.exports = router;