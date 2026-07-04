/**
 * Seed skript – vytvorí admin účet, ak ešte neexistuje.
 * Spustenie: npx prisma db seed  (alebo npm run db:seed)
 *
 * Heslo sa ukladá výhradne ako bcrypt hash. Po prvom prihlásení
 * odporúčame heslo zmeniť v Nastaveniach.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL ?? "lalatobis833@gmail.com";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "Heslo12345";

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Admin účet ${email} už existuje – seed preskočený.`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.create({
    data: {
      email,
      passwordHash,
      name: "Mamka",
      role: "admin",
      familySize: 4,
    },
  });
  console.log(`Vytvorený admin účet ${email}. Po prihlásení si zmeň heslo v Nastaveniach.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
