const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const swaggerUi = require("swagger-ui-express");
const path = require("node:path");
const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const postRoutes = require("./routes/posts");
const commentRoutes = require("./routes/comments");
const { uploadDirectory } = require("./middleware/upload");
const openapi = require("./openapi");
const errorHandler = require("./middleware/error-handler");
const HttpError = require("./utils/http-error");

const app = express();

app.disable("x-powered-by");
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use("/uploads", express.static(uploadDirectory));
app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (req, res) => {
  res.json({ success: true, data: { status: "ok" } });
});

app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapi));
app.get("/api/openapi.json", (req, res) => res.json(openapi));
app.use(
  "/api/auth",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (req, res) =>
      res.status(429).json({
        success: false,
        error: { message: "Too many authentication requests, please try again later" }
      })
  }),
  authRoutes
);
app.use("/api/users", userRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/comments", commentRoutes);

app.use((req, res, next) => next(new HttpError(404, "Route not found")));
app.use(errorHandler);

module.exports = app;
