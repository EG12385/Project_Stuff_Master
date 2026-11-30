// Role gate — use AFTER authMiddleware (which sets req.user). Fail-closed:
// rejects if there is no authenticated user or the user's role isn't in the
// allowed list. Example: router.post("/x", authMiddleware, requireRole("superadmin"), handler)
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    next();
  };
};

// Gate a section by an explicit module grant. Admin tier (superadmin/admin)
// always passes; everyone else needs user.modules[name] === true.
const isAdminTier = (u) => u?.role === "superadmin" || u?.role === "admin";
const requireModule = (name) => {
  return (req, res, next) => {
    if (isAdminTier(req.user) || req.user?.modules?.[name] === true) return next();
    return res.status(403).json({ message: "You don't have access to this section." });
  };
};

// Passes if admin tier or the user holds ANY of the listed module grants.
const requireAnyModule = (...names) => {
  return (req, res, next) => {
    if (isAdminTier(req.user)) return next();
    if (names.some((n) => req.user?.modules?.[n] === true)) return next();
    return res.status(403).json({ message: "You don't have access to this section." });
  };
};

export { requireRole, requireModule, requireAnyModule };
