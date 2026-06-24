const { PrismaClient } = require("@prisma/client");

// Singleton pattern - prevents creating a new connection pool on every
// nodemon reload in development.
let prisma;

if (!global._prismaClient) {
  global._prismaClient = new PrismaClient();
}
prisma = global._prismaClient;

module.exports = prisma;
