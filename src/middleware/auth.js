import User from '../models/User.js';

export async function requireUser(request, response, next) {
  try {
    if (!request.session?.userId) {
      return response.status(401).json({ message: 'Please sign in to continue.' });
    }

    const user = await User.findById(request.session.userId).select('name email address contactNumber role');
    if (!user) {
      request.session.destroy(() => {});
      return response.status(401).json({ message: 'Please sign in to continue.' });
    }

    request.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireAdmin(request, response, next) {
  if (request.user?.role !== 'admin') {
    return response.status(403).json({ message: 'Admin access required.' });
  }
  return next();
}
