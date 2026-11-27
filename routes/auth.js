const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { z } = require("zod");
const prisma = require("../config/database");
const HttpError = require("../utils/http-error");
const asyncHandler = require("../utils/async-handler");
const { sendPasswordResetEmail } = require("../services/email");

const router = require("express").Router();

const credentialsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(72)
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(72)
});

const tokenFor = (user) =>
  jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d"
  });

const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  profileImage: user.profileImage,
  createdAt: user.createdAt
});

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const input = credentialsSchema.parse(req.body);
    const password = await bcrypt.hash(input.password, 12);
    const user = await prisma.user.create({
      data: { name: input.name, email: input.email, password },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        profileImage: true,
        createdAt: true
      }
    });

    res.status(201).json({
      success: true,
      data: { user, token: tokenFor(user) }
    });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    if (!user || !(await bcrypt.compare(input.password, user.password))) {
      throw new HttpError(401, "Email or password is incorrect");
    }

    res.json({
      success: true,
      data: {
        user: publicUser(user),
        token: tokenFor(user)
      }
    });
  })
);

router.post(
  "/forgot-password",
  asyncHandler(async (req, res) => {
    const { email } = z
      .object({ email: z.string().trim().email().transform((value) => value.toLowerCase()) })
      .parse(req.body);

    const user = await prisma.user.findUnique({ where: { email } });
    let developmentToken;

    if (user) {
      const token = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordResetHash: tokenHash,
          passwordResetAt: new Date(Date.now() + 30 * 60 * 1000)
        }
      });

      const resetUrl = `${process.env.FRONTEND_URL || "http://localhost:3000"}/reset-password?token=${token}`;
      const emailSent = await sendPasswordResetEmail(user.email, resetUrl);
      if (!emailSent && process.env.NODE_ENV !== "production") {
        developmentToken = token;
      }
    }

    res.json({
      success: true,
      message: "If an account exists for that email, password reset instructions have been sent",
      ...(developmentToken ? { developmentToken } : {})
    });
  })
);

router.post(
  "/reset-password",
  asyncHandler(async (req, res) => {
    const { token, password } = z
      .object({ token: z.string().min(1), password: z.string().min(8).max(72) })
      .parse(req.body);

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const user = await prisma.user.findFirst({
      where: { passwordResetHash: tokenHash, passwordResetAt: { gt: new Date() } }
    });

    if (!user) {
      throw new HttpError(400, "Password reset token is invalid or expired");
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: await bcrypt.hash(password, 12),
        passwordResetHash: null,
        passwordResetAt: null
      }
    });

    res.json({ success: true, message: "Password has been reset" });
  })
);

module.exports = router;
