const id = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "string", format: "uuid" }
};

const jsonBody = (schema) => ({
  required: true,
  content: { "application/json": { schema } }
});

const secured = (summary, responses, parameters = []) => ({
  summary,
  security: [{ bearerAuth: [] }],
  parameters,
  responses
});

const publicResponses = {
  "200": { description: "Successful response" },
  "400": { description: "Invalid request" },
  "404": { description: "Resource not found" },
  "500": { description: "Server error" }
};

module.exports = {
  openapi: "3.0.3",
  info: {
    title: "Blog Platform API",
    version: "1.0.0",
    description: "REST API for users, blog posts, comments, and password recovery."
  },
  servers: [{ url: "/" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" }
    },
    schemas: {
      User: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          name: { type: "string" },
          email: { type: "string", format: "email" },
          role: { type: "string", enum: ["user", "admin"] },
          profileImage: { type: "string", nullable: true }
        }
      },
      Error: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          error: { type: "object", properties: { message: { type: "string" } } }
        }
      }
    }
  },
  paths: {
    "/api/auth/register": {
      post: {
        summary: "Register an account",
        requestBody: jsonBody({
          type: "object",
          required: ["name", "email", "password"],
          properties: {
            name: { type: "string", minLength: 2 },
            email: { type: "string", format: "email" },
            password: { type: "string", minLength: 8 }
          }
        }),
        responses: {
          "201": { description: "Account created with JWT" },
          "400": { description: "Invalid input" },
          "409": { description: "Email already registered" }
        }
      }
    },
    "/api/auth/login": {
      post: {
        summary: "Log in",
        requestBody: jsonBody({
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", format: "email" },
            password: { type: "string" }
          }
        }),
        responses: {
          "200": { description: "Account and JWT" },
          "401": { description: "Invalid credentials" }
        }
      }
    },
    "/api/auth/forgot-password": {
      post: {
        summary: "Request a password reset email",
        requestBody: jsonBody({
          type: "object",
          required: ["email"],
          properties: { email: { type: "string", format: "email" } }
        }),
        responses: { "200": { description: "Reset instructions requested" } }
      }
    },
    "/api/auth/reset-password": {
      post: {
        summary: "Reset password using a one-time token",
        requestBody: jsonBody({
          type: "object",
          required: ["token", "password"],
          properties: {
            token: { type: "string" },
            password: { type: "string", minLength: 8 }
          }
        }),
        responses: { "200": { description: "Password reset" }, "400": { description: "Token invalid or expired" } }
      }
    },
    "/api/users/me": {
      get: secured("Get current user profile", { ...publicResponses, "401": { description: "Authentication required" } })
    },
    "/api/users/update": {
      patch: {
        ...secured("Update profile name or image", { ...publicResponses, "401": { description: "Authentication required" } }),
        requestBody: {
          content: {
            "application/json": { schema: { type: "object", properties: { name: { type: "string" }, profileImage: { type: "string", format: "uri" } } } },
            "multipart/form-data": { schema: { type: "object", properties: { name: { type: "string" }, profileImage: { type: "string", format: "binary" } } } }
          }
        }
      }
    },
    "/api/posts": {
      get: {
        summary: "List posts",
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 10, maximum: 100 } },
          { name: "search", in: "query", schema: { type: "string" } }
        ],
        responses: { "200": { description: "Paginated posts" }, "400": { description: "Invalid query" } }
      },
      post: {
        ...secured("Create a post", { "201": { description: "Post created" }, "400": { description: "Invalid input" }, "401": { description: "Authentication required" } }),
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { type: "object", required: ["title", "content"], properties: { title: { type: "string" }, content: { type: "string" }, image: { type: "string", format: "uri" } } } },
            "multipart/form-data": { schema: { type: "object", required: ["title", "content"], properties: { title: { type: "string" }, content: { type: "string" }, image: { type: "string", format: "binary" } } } }
          }
        }
      }
    },
    "/api/posts/{id}": {
      get: { summary: "Get a post and its comments", parameters: [id], responses: publicResponses },
      patch: {
        ...secured("Update a post (owner or admin)", { "200": { description: "Post updated" }, "401": { description: "Authentication required" }, "403": { description: "Not the owner" }, "404": { description: "Post not found" } }, [id]),
        requestBody: {
          content: {
            "application/json": { schema: { type: "object", properties: { title: { type: "string" }, content: { type: "string" }, image: { type: "string", nullable: true } } } },
            "multipart/form-data": { schema: { type: "object", properties: { title: { type: "string" }, content: { type: "string" }, image: { type: "string", format: "binary" } } } }
          }
        }
      },
      delete: secured("Delete a post (owner or admin)", { "200": { description: "Post deleted" }, "401": { description: "Authentication required" }, "403": { description: "Not the owner" }, "404": { description: "Post not found" } }, [id])
    },
    "/api/comments/{postId}": {
      get: {
        summary: "List comments for a post",
        parameters: [{ name: "postId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: publicResponses
      },
      post: {
        ...secured("Comment on a post", { "201": { description: "Comment created" }, "401": { description: "Authentication required" }, "404": { description: "Post not found" } }, [{ name: "postId", in: "path", required: true, schema: { type: "string", format: "uuid" } }]),
        requestBody: jsonBody({ type: "object", required: ["content"], properties: { content: { type: "string" } } })
      }
    },
    "/api/comments/{id}": {
      patch: {
        ...secured("Update a comment (owner or admin)", { "200": { description: "Comment updated" }, "401": { description: "Authentication required" }, "403": { description: "Not the owner" }, "404": { description: "Comment not found" } }, [id]),
        requestBody: jsonBody({ type: "object", required: ["content"], properties: { content: { type: "string" } } })
      },
      delete: secured("Delete a comment (owner or admin)", { "200": { description: "Comment deleted" }, "401": { description: "Authentication required" }, "403": { description: "Not the owner" }, "404": { description: "Comment not found" } }, [id])
    }
  }
};
