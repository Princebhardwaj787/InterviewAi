export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Not authorized",
        data: null,
      });
    }

    if (req.user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "Not authorized, account is deactivated",
        data: null,
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action",
        data: null,
      });
    }

    next();
  };

export const requireOrganization = (req, res, next) => {
  if (!req.user?.organization) {
    return res.status(400).json({
      success: false,
      message: "Join an organization with your college code first",
      data: null,
    });
  }
  next();
};
