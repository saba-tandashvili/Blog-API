const { ZodError } = require("zod");
const { Prisma } = require("@prisma/client");
const HttpError = require("../utils/http-error");

module.exports = function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        message: "Validation failed",
        details: error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      }
    });
  }

  if (error.name === "PrismaClientInitializationError") {
    return res.status(503).json({
      success: false,
      error: {
        message: "Database unavailable. Check that PostgreSQL is running and DATABASE_URL has the correct host, database, and credentials."
      }
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        error: { message: "A record with this value already exists" }
      });
    }

    if (error.code === "P2025") {
      return res.status(404).json({
        success: false,
        error: { message: "Resource not found" }
      });
    }
  }

  if (error instanceof HttpError) {
    return res.status(error.status).json({
      success: false,
      error: {
        message: error.message,
        ...(error.details ? { details: error.details } : {})
      }
    });
  }

  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({
      success: false,
      error: { message: "Invalid JSON request body" }
    });
  }

  if (error.name === "MulterError") {
    return res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
      success: false,
      error: { message: error.message }
    });
  }

  if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({
      success: false,
      error: {
        message: error.status === 413 ? "Request is too large" : error.message
      }
    });
  }

  if (process.env.NODE_ENV !== "production") {
    console.error(error);
  }

  return res.status(500).json({
    success: false,
    error: { message: "Internal server error" }
  });
};
