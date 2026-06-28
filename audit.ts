import { prisma } from "@/utils/prisma";

interface AuditInput {
  userId?: string | null;
  entityType: string;
  entityId?: string | null;
  action: "CREATE" | "UPDATE" | "DELETE" | "VOID" | "ESCALATE" | "RESOLVE";
  diff?: Record<string, unknown>;
}

/**
 * Fire-and-forget audit trail write. Never throws into the calling request —
 * a failed audit write should be logged, not block the user's action.
 */
export const recordAudit = async ({ userId, entityType, entityId, action, diff }: AuditInput) => {
  try {
    await prisma.auditLog.create({
      data: {
        userId: userId ?? undefined,
        entityType,
        entityId: entityId ?? undefined,
        action,
        diff: diff ?? undefined,
      },
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[audit] failed to write audit log", err);
  }
};
