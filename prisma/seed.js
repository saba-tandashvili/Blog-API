require("dotenv").config();
const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD before seeding an admin account");
  }

  if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD must contain at least 12 characters");
  }

  const admin = await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    update: { role: "admin" },
    create: {
      name: process.env.ADMIN_NAME || "Administrator",
      email: email.toLowerCase(),
      password: await bcrypt.hash(password, 12),
      role: "admin"
    },
    select: { id: true, email: true, role: true }
  });

  console.log(`Admin account ready: ${admin.email}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
