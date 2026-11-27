const jwt = require("jsonwebtoken");
const prisma = require("../config/database");
const HttpError = require("../utils/http-error");
const asyncHandler = require("../utils/async-handler");

const authenticate = asyncHandler(async (req, res, next) => {
  const authorization = req.headers.authorization;
  if (!authorization || !authorization.startsWith("Bearer ")) {
    throw new HttpError(401, "Authentication required");
  }

  let payload;
  try {
    payload = jwt.verify(authorization.slice(7), process.env.JWT_SECRET);
  } catch {
    throw new HttpError(401, "Invalid or expired token");
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, name: true, email: true, role: true, profileImage: true }
  });

  if (!user) {
    throw new HttpError(401, "User account no longer exists");
  }

  req.user = user;
  next();
});

module.exports = { authenticate };
