function adminAuth(req, res, next) {
  const token = req.headers["x-admin-token"];
  const expected = process.env.ADMIN_TOKEN || "local_admin_123";

  if (!token || token !== expected) {
    return res.status(401).json({
      error: "unauthorized",
      message: "Missing/invalid X-Admin-Token",
    });
  }
  next();
}

module.exports = adminAuth;
