import { prisma } from "@/utils/prisma";
import { AppError } from "@/utils/asyncHandler";
import { Prisma } from "@prisma/client";

interface ListFilters {
  search?: string;
  status?: string;
  riskBand?: string;
  assignedStaffId?: string;
}

export const pharmaciesService = {
  async list(filters: ListFilters) {
    const where: Prisma.PharmacyWhereInput = {};

    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: "insensitive" } },
        { ownerName: { contains: filters.search, mode: "insensitive" } },
        { city: { contains: filters.search, mode: "insensitive" } },
      ];
    }
    if (filters.status) where.status = filters.status as never;
    if (filters.assignedStaffId) where.assignedStaffId = filters.assignedStaffId;

    const pharmacies = await prisma.pharmacy.findMany({
      where,
      include: { riskScore: true, assignedStaff: { select: { id: true, fullName: true } } },
      orderBy: { name: "asc" },
    });

    // riskBand filter applied post-query since it lives on the related riskScore row
    if (filters.riskBand) {
      return pharmacies.filter((p) => p.riskScore?.band === filters.riskBand);
    }
    return pharmacies;
  },

  async getById(id: string) {
    const pharmacy = await prisma.pharmacy.findUnique({
      where: { id },
      include: {
        riskScore: true,
        assignedStaff: { select: { id: true, fullName: true, phone: true } },
        invoices: { orderBy: { dueDate: "desc" }, take: 50 },
        payments: { orderBy: { paymentDate: "desc" }, take: 50 },
        promises: { orderBy: { promisedDate: "desc" }, take: 20 },
        escalations: { where: { status: "OPEN" } },
      },
    });

    if (!pharmacy) throw new AppError("Pharmacy not found", 404);
    return pharmacy;
  },

  async create(data: {
    name: string;
    ownerName?: string;
    phone?: string;
    whatsappNumber?: string;
    email?: string;
    address?: string;
    city?: string;
    gstin?: string;
    drugLicenseNo?: string;
    creditLimit?: number;
    paymentTermsDays?: number;
    assignedStaffId?: string;
  }) {
    const pharmacy = await prisma.pharmacy.create({ data });
    // Seed an initial neutral risk score row so dashboards don't break on a brand-new pharmacy
    await prisma.riskScore.create({
      data: {
        pharmacyId: pharmacy.id,
        score: 100,
        band: "TRUSTED_PARTNER",
        outstandingAmount: 0,
        overdueDays: 0,
      },
    });
    return pharmacy;
  },

  async update(id: string, data: Prisma.PharmacyUpdateInput) {
    await this.getById(id); // throws 404 if missing
    return prisma.pharmacy.update({ where: { id }, data });
  },

  async setStatus(id: string, status: "ACTIVE" | "BLOCKED" | "ONBOARDING") {
    await this.getById(id);
    return prisma.pharmacy.update({ where: { id }, data: { status } });
  },
};
