require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const { errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const chatRoutes = require('./routes/chatRoutes');
const User = require('./models/User');

const app = express();
const server = http.createServer(app);

// Parse CORS origins from .env
const allowedOrigins = process.env.CORS_ORIGIN 
  ? process.env.CORS_ORIGIN.split(',').map(origin => origin.trim())
  : ["http://localhost:3000", "http://127.0.0.1:5500", "http://127.0.0.1:3000"];

// Configure CORS
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1 || allowedOrigins.includes('*')) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

// Configure Socket.IO with CORS
const io = socketIo(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
  }
});

// Connect to MongoDB
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/whatsapp_clone', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
};

connectDB();

// Middleware
app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Handle preflight requests
app.options('*', cors(corsOptions));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/chats', chatRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

// Socket.IO middleware for authentication
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication error'));
    }
    
    // Simple token verification (in production, use JWT verification)
    socket.userId = socket.handshake.auth.userId;
    next();
  } catch (error) {
    next(new Error('Authentication error'));
  }
});

// Store online users
const onlineUsers = new Map();

io.on('connection', (socket) => {
  console.log('User connected:', socket.userId);
  
  // Add user to online users
  onlineUsers.set(socket.userId, socket.id);
  
  // Update user status
  User.findByIdAndUpdate(socket.userId, {
    isOnline: true,
    lastSeen: Date.now()
  }).exec();
  
  // Emit online status to all users
  io.emit('userStatus', {
    userId: socket.userId,
    isOnline: true
  });
  
  // Join user to their personal room
  socket.join(`user_${socket.userId}`);
  
  // Join chat rooms
  socket.on('joinChat', (chatId) => {
    socket.join(`chat_${chatId}`);
    console.log(`User ${socket.userId} joined chat ${chatId}`);
  });
  
  // Leave chat room
  socket.on('leaveChat', (chatId) => {
    socket.leave(`chat_${chatId}`);
    console.log(`User ${socket.userId} left chat ${chatId}`);
  });
  
  // Send message
  socket.on('sendMessage', (data) => {
    console.log('Message received:', data);
    // Broadcast to chat room
    io.to(`chat_${data.chatId}`).emit('newMessage', data.message);
    
    // Notify other users in chat about typing stop
    socket.to(`chat_${data.chatId}`).emit('stopTyping', {
      userId: socket.userId
    });
  });
  
  // Typing indicator
  socket.on('typing', (data) => {
    socket.to(`chat_${data.chatId}`).emit('typing', {
      userId: socket.userId,
      isTyping: data.isTyping
    });
  });
  
  // Message read receipt
  socket.on('messageRead', (data) => {
    socket.to(`chat_${data.chatId}`).emit('messageRead', {
      messageId: data.messageId,
      userId: socket.userId
    });
  });
  
  // Disconnect
  socket.on('disconnect', async () => {
    console.log('User disconnected:', socket.userId);
    
    onlineUsers.delete(socket.userId);
    
    // Update user status
    await User.findByIdAndUpdate(socket.userId, {
      isOnline: false,
      lastSeen: Date.now()
    }).exec();
    
    // Emit offline status
    io.emit('userStatus', {
      userId: socket.userId,
      isOnline: false,
      lastSeen: Date.now()
    });
  });
});

// Error handling middleware
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Allowed CORS origins: ${allowedOrigins.join(', ')}`);
  console.log(`API Base URL: http://localhost:${PORT}/api`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});