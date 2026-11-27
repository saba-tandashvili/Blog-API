const router = require("express").Router();
const { z } = require("zod");
const prisma = require("../config/database");
const asyncHandler = require("../utils/async-handler");
const HttpError = require("../utils/http-error");
const { authenticate } = require("../middleware/auth");
const { imageUpload } = require("../middleware/upload");

router.get(
  "/me",
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        profileImage: true,
        createdAt: true,
        updatedAt: true
      }
    });
    res.json({ success: true, data: { user } });
  })
);

router.patch(
  "/update",
  authenticate,
  imageUpload.single("profileImage"),
  asyncHandler(async (req, res) => {
    const input = z
      .object({
        name: z.string().trim().min(2).max(80).optional(),
        profileImage: z.string().url().max(2048).nullable().optional()
      })
      .parse({
        ...(req.body.name !== undefined ? { name: req.body.name } : {}),
        ...(req.body.profileImage !== undefined ? { profileImage: req.body.profileImage } : {})
      });

    if (Object.keys(input).length === 0 && !req.file) {
      throw new HttpError(400, "Provide a name or profile image");
    }

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...input,
        ...(req.file ? { profileImage: `/uploads/${req.file.filename}` } : {})
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        profileImage: true,
        updatedAt: true
      }
    });
    res.json({ success: true, data: { user } });
  })
);

module.exports = router;
