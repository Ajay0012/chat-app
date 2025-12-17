const User = require('../models/User');
const { generateToken } = require('../middleware/auth');

// @desc    Register new user
// @route   POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { name, phone, email, password } = req.body;

    // Check if user exists
    const userExists = await User.findOne({ 
      $or: [{ phone }, { email }] 
    });

    if (userExists) {
      return res.status(400).json({ 
        message: 'User with this phone or email already exists' 
      });
    }

    // Create user
    const user = await User.create({
      name,
      phone,
      email,
      password
    });

    if (user) {
      res.status(201).json({
        _id: user._id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        profilePic: user.profilePic,
        status: user.status,
        token: generateToken(user._id)
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { phone, password } = req.body;

    // Check for user by phone
    const user = await User.findOne({ phone });

    if (user && (await user.comparePassword(password))) {
      // Update last seen and online status
      user.lastSeen = Date.now();
      user.isOnline = true;
      await user.save();

      res.json({
        _id: user._id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        profilePic: user.profilePic,
        status: user.status,
        isOnline: user.isOnline,
        lastSeen: user.lastSeen,
        token: generateToken(user._id)
      });
    } else {
      res.status(401).json({ message: 'Invalid phone number or password' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user profile
// @route   GET /api/auth/profile
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
exports.updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      user.name = req.body.name || user.name;
      user.email = req.body.email || user.email;
      user.status = req.body.status || user.status;
      user.profilePic = req.body.profilePic || user.profilePic;

      if (req.body.password) {
        user.password = req.body.password;
      }

      const updatedUser = await user.save();

      res.json({
        _id: updatedUser._id,
        name: updatedUser.name,
        phone: updatedUser.phone,
        email: updatedUser.email,
        profilePic: updatedUser.profilePic,
        status: updatedUser.status,
        token: generateToken(updatedUser._id)
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};