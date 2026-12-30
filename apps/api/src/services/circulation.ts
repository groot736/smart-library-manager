import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { HttpError } from "../middlewares/error";

export const reader = { select: { id: true, name: true, email: true, role: true } };
export const conflict = (message: string): never => { throw new HttpError(409, message); };
export const active = ["PENDING", "APPROVED"] as const;

export async function queue(tx: Prisma.TransactionClient, bookId: string) {
  const waiting = await tx.reservation.findMany({
    where: { bookId, status: { in: [...active] } },
    orderBy: [{ requestedAt: "asc" }, { id: "asc" }],
  });
  for (const [index, row] of waiting.entries()) {
    if (row.queuePosition !== index + 1) {
      row.queuePosition = index + 1;
      await tx.reservation.update({ where: { id: row.id }, data: { queuePosition: index + 1 } });
    }
  }
  return waiting;
}

// Every operation takes the same title lock before touching readers, loans or the queue.
export function withBook<T>(bookId: string, run: (tx: Prisma.TransactionClient,
  available: number, waiting: Awaited<ReturnType<typeof queue>>) => Promise<T>) {
  return prisma.$transaction(async tx => {
    const [book] = await tx.$queryRaw<{availableCopies: number}[]>
      `SELECT "availableCopies" FROM "Book" WHERE id = ${bookId} FOR UPDATE`;
    if (!book) throw new HttpError(404, "Book not found");
    await tx.reservation.updateMany({
      where: { bookId, status: "APPROVED", expiresAt: { lte: new Date() } },
      data: { status: "CANCELLED" },
    });
    const result = await run(tx, book.availableCopies, await queue(tx, bookId));
    await queue(tx, bookId);
    return result;
  });
}

export async function expireDue() {
  const rows = await prisma.reservation.findMany({
    where: { status: "APPROVED", expiresAt: { lte: new Date() } },
    distinct: ["bookId"], select: { bookId: true },
  });
  for (const row of rows) await withBook(row.bookId, async () => undefined);
}
