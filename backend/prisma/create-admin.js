require("dotenv").config();
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Admin@1234", 12);

  const admin = await prisma.user.upsert({
    where: { universityEmail: "admin@szabist-isb.pk" },
    update: { role: "SUPER_ADMIN", isVerified: true, passwordHash },
    create: {
      universityEmail: "admin@szabist-isb.pk",
      passwordHash,
      fullName: "System Administrator",
      role: "SUPER_ADMIN",
      isVerified: true,
    },
  });

  console.log(`✅ Admin user ready:`);
  console.log(`   Email   : ${admin.universityEmail}`);
  console.log(`   Password: Admin@1234`);
  console.log(`   Role    : ${admin.role}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
