import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import HttpError from '../utils/httpError.js';

export function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

async function userFromRequest(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    return await User.findById(payload.id);
  } catch {
    return null;
  }
}

/** Requires a valid JWT; sets req.user. */
export async function protect(req, _res, next) {
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, 'Please log in to continue');
  req.user = user;
  next();
}

/** Sets req.user when a valid token is sent, but does not require one. */
export async function optionalAuth(req, _res, next) {
  req.user = await userFromRequest(req);
  next();
}

export function authorize(...roles) {
  return (req, _res, next) => {
    if (!roles.includes(req.user.role)) throw new HttpError(403, 'You do not have access to this action');
    next();
  };
}
