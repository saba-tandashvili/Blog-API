const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const multer = require("multer");
const HttpError = require("../utils/http-error");

const defaultUploadDirectory = process.env.VERCEL ? "/tmp/uploads" : "uploads";
const uploadDirectory = path.resolve(process.env.UPLOAD_DIR || defaultUploadDirectory);
fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, callback) => callback(null, uploadDirectory),
  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(null, `${crypto.randomUUID()}${extension}`);
  }
});

const imageUpload = multer({
  storage,
  limits: {
    fileSize: Number(process.env.MAX_FILE_SIZE_MB || 5) * 1024 * 1024,
    files: 1
  },
  fileFilter: (req, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mimetype)) {
      return callback(new HttpError(400, "Only JPEG, PNG, WebP, and GIF images are allowed"));
    }
    callback(null, true);
  }
});

module.exports = { imageUpload, uploadDirectory };
