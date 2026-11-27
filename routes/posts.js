const router = require("express").Router();
const { z } = require("zod");
const prisma = require("../config/database");
const HttpError = require("../utils/http-error");
const asyncHandler = require("../utils/async-handler");
const { authenticate } = require("../middleware/auth");
const { imageUpload } = require("../middleware/upload");

const postInput = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  content: z.string().trim().min(1).max(50000).optional(),
  image: z.string().url().max(2048).nullable().optional()
});

const canManage = (user, authorId) => user.role === "admin" || user.id === authorId;

router.post(
  "/",
  authenticate,
  imageUpload.single("image"),
  asyncHandler(async (req, res) => {
    const input = z
      .object({
        title: z.string().trim().min(3).max(200),
        content: z.string().trim().min(1).max(50000),
        image: z.string().url().max(2048).optional()
      })
      .parse({
        title: req.body.title,
        content: req.body.content,
        ...(req.body.image ? { image: req.body.image } : {})
      });

    const post = await prisma.post.create({
      data: {
        ...input,
        image: req.file ? `/uploads/${req.file.filename}` : input.image,
        authorId: req.user.id
      },
      include: {
        author: { select: { id: true, name: true, profileImage: true } },
        _count: { select: { comments: true } }
      }
    });
    res.status(201).json({ success: true, data: { post } });
  })
);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { page, limit, search } = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(10),
        search: z.string().trim().max(100).optional()
      })
      .parse(req.query);

    const where = search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" } },
            { content: { contains: search, mode: "insensitive" } }
          ]
        }
      : {};

    const [posts, total] = await prisma.$transaction([
      prisma.post.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          author: { select: { id: true, name: true, profileImage: true } },
          _count: { select: { comments: true } }
        }
      }),
      prisma.post.count({ where })
    ]);

    res.json({
      success: true,
      data: {
        posts,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) }
      }
    });
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = z.string().uuid().parse(req.params.id);
    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, name: true, profileImage: true } },
        comments: {
          orderBy: { createdAt: "asc" },
          include: {
            user: { select: { id: true, name: true, profileImage: true } }
          }
        },
        _count: { select: { comments: true } }
      }
    });
    if (!post) throw new HttpError(404, "Post not found");
    res.json({ success: true, data: { post } });
  })
);

router.patch(
  "/:id",
  authenticate,
  imageUpload.single("image"),
  asyncHandler(async (req, res) => {
    const id = z.string().uuid().parse(req.params.id);
    const input = postInput.parse({
      ...(req.body.title !== undefined ? { title: req.body.title } : {}),
      ...(req.body.content !== undefined ? { content: req.body.content } : {}),
      ...(req.body.image !== undefined
        ? { image: req.body.image === "" ? null : req.body.image }
        : {})
    });

    if (Object.keys(input).length === 0 && !req.file) {
      throw new HttpError(400, "Provide at least one field to update");
    }

    const existing = await prisma.post.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Post not found");
    if (!canManage(req.user, existing.authorId)) {
      throw new HttpError(403, "You cannot edit this post");
    }

    const post = await prisma.post.update({
      where: { id },
      data: {
        ...input,
        ...(req.file ? { image: `/uploads/${req.file.filename}` } : {})
      },
      include: {
        author: { select: { id: true, name: true, profileImage: true } },
        _count: { select: { comments: true } }
      }
    });
    res.json({ success: true, data: { post } });
  })
);

router.delete(
  "/:id",
  authenticate,
  asyncHandler(async (req, res) => {
    const id = z.string().uuid().parse(req.params.id);
    const post = await prisma.post.findUnique({ where: { id } });
    if (!post) throw new HttpError(404, "Post not found");
    if (!canManage(req.user, post.authorId)) {
      throw new HttpError(403, "You cannot delete this post");
    }
    await prisma.post.delete({ where: { id } });
    res.json({ success: true, message: "Post deleted" });
  })
);

module.exports = router;
