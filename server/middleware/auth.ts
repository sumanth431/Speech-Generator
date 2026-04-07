import jwt from "jsonwebtoken";

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.warn("⚠️ JWT_SECRET not found in environment variables. Using fallback secret.");
    return "fallback_secret_for_development_only";
  }
  return secret;
};

export const authenticate = (req: any, res: any, next: any) => {
  const token = req.cookies?.token;
  
  if (!token) {
    console.warn(`[Auth] No token found in cookies for ${req.method} ${req.originalUrl}`);
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret) as { userId: string };
    req.userId = decoded.userId;
    next();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[Auth] Token verification failed for ${req.method} ${req.originalUrl}:`, msg);
    res.clearCookie("token", { path: "/", sameSite: "none", secure: true });
    res.status(401).json({ message: "Session expired or invalid" });
  }
};

export { getJwtSecret };
