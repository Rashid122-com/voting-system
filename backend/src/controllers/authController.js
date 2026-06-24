const authService = require("../services/authService");

const REFRESH_COOKIE_NAME = "refreshToken";
const isProd = process.env.NODE_ENV === "production";

const refreshCookieOptions = {
  httpOnly: true,
  secure: isProd, // require HTTPS in production
  sameSite: "strict",
  path: "/api/auth",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days, matches JWT_REFRESH_EXPIRY default
};

async function register(req, res, next) {
  try {
    const result = await authService.registerUser({ ...req.body, req });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function resendVerification(req, res, next) {
  try {
    const result = await authService.resendVerification(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

async function verify(req, res, next) {
  try {
    const result = await authService.verifyUser(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { accessToken, refreshToken, user } = await authService.loginUser({ ...req.body, req });
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions);
    res.status(200).json({ accessToken, user });
  } catch (err) {
    next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const token = req.cookies[REFRESH_COOKIE_NAME];
    if (!token) return res.status(401).json({ error: "No refresh token provided" });

    const { accessToken } = await authService.refreshAccessToken({ refreshToken: token });
    res.status(200).json({ accessToken });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    await authService.logoutUser({ userId: req.user.id });
    res.clearCookie(REFRESH_COOKIE_NAME, { path: "/api/auth" });
    res.status(200).json({ message: "Logged out." });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, resendVerification, verify, login, refresh, logout };
