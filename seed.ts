import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  const passwordHash = await bcrypt.hash("ChangeMe123!", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@mediwave.example" },
    update: {},
    create: {
      fullName: "Super Admin",
      email: "admin@mediwave.example",
      passwordHash,
      role: "SUPER_ADMIN",
    },
  });

  const staff = await prisma.user.upsert({
    where: { email: "staff@mediwave.example" },
    update: {},
    create: {
      fullName: "Collection Staff Demo",
      email: "staff@mediwave.example",
      passwordHash,
      role: "COLLECTION_STAFF",
      territory: "Hyderabad Central",
    },
  });

  const pharmacy = await prisma.pharmacy.upsert({
    where: { id: "00000000-0000-0000-0000-000000000001" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000001",
      name: "Sri Sai Medical Stores",
      ownerName: "K. Ramesh",
      phone: "9876543210",
      whatsappNumber: "9876543210",
      city: "Hyderabad",
      creditLimit: 100000,
      paymentTermsDays: 30,
      assignedStaffId: staff.id,
    },
  });

  await prisma.riskScore.upsert({
    where: { pharmacyId: pharmacy.id },
    update: {},
    create: {
      pharmacyId: pharmacy.id,
      score: 100,
      band: "TRUSTED_PARTNER",
      outstandingAmount: 0,
      overdueDays: 0,
    },
  });

  const overdueDate = new Date();
  overdueDate.setDate(overdueDate.getDate() - 45);

  await prisma.invoice.upsert({
    where: { invoiceNumber: "INV-DEMO-001" },
    update: {},
    create: {
      pharmacyId: pharmacy.id,
      invoiceNumber: "INV-DEMO-001",
      invoiceDate: new Date(new Date().setDate(new Date().getDate() - 60)),
      dueDate: overdueDate,
      amount: 45000,
      createdById: admin.id,
    },
  });

  console.log("Seed complete.");
  console.log("Login with: admin@mediwave.example / ChangeMe123! (CHANGE THIS PASSWORD IMMEDIATELY)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
