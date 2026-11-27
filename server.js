require("dotenv").config();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing. Copy .env.example to .env and set your PostgreSQL connection string.");
}

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
  throw new Error("JWT_SECRET is missing or too short. Set it in .env to a random value of at least 24 characters.");
}

const app = require("./app");
const prisma = require("./config/database");
const port = Number(process.env.PORT || 3000);

const server = app.listen(port, () => {
  console.log(`Blog Platform API listening on port ${port}`);
});

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
