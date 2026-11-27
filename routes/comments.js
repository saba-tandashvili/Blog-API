const router = require("express").Router();
const { z } = require("zod");
const prisma = require("../config/database");
const HttpError = require("../utils/http-error");
const asyncHandler = require("../utils/async-handler");
const { authenticate } = require("../middleware/auth");

const canManage = (user, authorId) => user.role === "admin" || user.id === authorId;

router.post(
  "/:postId",
  authenticate,
  asyncHandler(async (req, res) => {
    const postId = z.string().uuid().parse(req.params.postId);
    const { content } = z
      .object({ content: z.string().trim().min(1).max(10000) })
      .parse(req.body);

    const postExists = await prisma.post.findUnique({
      where: { id: postId },
      select: { id: true }
    });
    if (!postExists) throw new HttpError(404, "Post not found");

    const comment = await prisma.comment.create({
      data: { content, postId, userId: req.user.id },
      include: {
        user: { select: { id: true, name: true, profileImage: true } }
      }
    });
    res.status(201).json({ success: true, data: { comment } });
  })
);

router.get(
  "/:postId",
  asyncHandler(async (req, res) => {
    const postId = z.string().uuid().parse(req.params.postId);
    const postExists = await prisma.post.findUnique({
      where: { id: postId },
      select: { id: true }
    });
    if (!postExists) throw new HttpError(404, "Post not found");

    const comments = await prisma.comment.findMany({
      where: { postId },
      orderBy: { createdAt: "asc" },
      include: {
        user: { select: { id: true, name: true, profileImage: true } }
      }
    });
    res.json({ success: true, data: { comments } });
  })
);

router.patch(
  "/:id",
  authenticate,
  asyncHandler(async (req, res) => {
    const id = z.string().uuid().parse(req.params.id);
    const { content } = z
      .object({ content: z.string().trim().min(1).max(10000) })
      .parse(req.body);

    const existing = await prisma.comment.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Comment not found");
    if (!canManage(req.user, existing.userId)) {
      throw new HttpError(403, "You cannot edit this comment");
    }

    const comment = await prisma.comment.update({
      where: { id },
      data: { content },
      include: {
        user: { select: { id: true, name: true, profileImage: true } }
      }
    });
    res.json({ success: true, data: { comment } });
  })
);

router.delete(
  "/:id",
  authenticate,
  asyncHandler(async (req, res) => {
    const id = z.string().uuid().parse(req.params.id);
    const comment = await prisma.comment.findUnique({ where: { id } });
    if (!comment) throw new HttpError(404, "Comment not found");
    if (!canManage(req.user, comment.userId)) {
      throw new HttpError(403, "You cannot delete this comment");
    }
    await prisma.comment.delete({ where: { id } });
    res.json({ success: true, message: "Comment deleted" });
  })
);

module.exports = router;
