import jwt from "jsonwebtoken";
import User from "../models/user.js";

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    const token = authHeader.split(" ")[1]; //Bearer dhghjhdkjfg

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    // A blocked account can't use an existing session either.
    if (user.status === "disabled") {
      return res.status(403).json({ message: "This account has been blocked." });
    }

    req.user = user;
    next();
  } catch (error) {
    // An expired / malformed token is an auth failure (401), not a server error.
    // Returning 401 lets the client's interceptor log the user out cleanly and
    // send them to sign in, instead of silently failing every request.
    if (error?.name === "TokenExpiredError" || error?.name === "JsonWebTokenError") {
      return res.status(401).json({ message: "Session expired. Please sign in again." });
    }
    console.log(error);
    res.status(500).json({
      message: "Internal server error",
    });
  }
};

export default authMiddleware;