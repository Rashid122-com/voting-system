const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const departments = [
  { name: "Computer Science", code: "CS" },
  { name: "Electrical Engineering", code: "EE" },
  { name: "Business Administration", code: "BBA" },
  { name: "Mechanical Engineering", code: "ME" },
  { name: "Social Sciences", code: "SS" },
];

async function main() {
  for (const dept of departments) {
    // eslint-disable-next-line no-await-in-loop
    await prisma.department.upsert({
      where: { code: dept.code },
      update: {},
      create: dept,
    });
  }
  // eslint-disable-next-line no-console
  console.log(`Seeded ${departments.length} departments.`);
}

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
