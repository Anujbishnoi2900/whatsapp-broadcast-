const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const userRepo = require('../repositories/user.repository');

/**
 * Sign a JWT for the given userId.
 * @param {number} userId
 * @returns {string} Signed JWT token
 */
function signToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

/**
 * Register a new user.
 * @param {{ name: string, email: string, password: string }} data
 * @returns {Promise<{ token: string, user: { id: number, name: string, email: string } }>}
 * @throws {{ status: 409, message: string }} If email is already registered
 */
async function register({ name, email, password }) {
  const existing = await userRepo.findByEmail(email);
  if (existing) {
    const err = new Error('Email already registered');
    err.status = 409;
    throw err;
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const userId = await userRepo.create({ name, email, password: hashedPassword });

  const token = signToken(userId);
  return {
    token,
    user: { id: userId, name, email },
  };
}

/**
 * Log in an existing user.
 * @param {{ email: string, password: string }} data
 * @returns {Promise<{ token: string, user: { id: number, name: string, email: string } }>}
 * @throws {{ status: 401, message: string }} If credentials are invalid
 */
async function login({ email, password }) {
  const user = await userRepo.findByEmail(email);
  if (!user) {
    const err = new Error('Invalid credentials');
    err.status = 401;
    throw err;
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    const err = new Error('Invalid credentials');
    err.status = 401;
    throw err;
  }

  const token = signToken(user.id);
  return {
    token,
    user: { id: user.id, name: user.name, email: user.email },
  };
}

module.exports = { register, login };
