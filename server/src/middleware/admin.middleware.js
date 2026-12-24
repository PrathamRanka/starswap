import prisma from '../config/prisma.js';

const adminMiddleware = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      select: { role: true, isBlocked: true }
    });

    if (!user || user.isBlocked || user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Admin access required.' }
      });
    }

    return next();
  } catch (error) {
    return next(error);
  }
};

export default adminMiddleware;
