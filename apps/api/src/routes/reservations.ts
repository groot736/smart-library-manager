import { Role } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authenticate, AuthRequest, authorize } from "../middlewares/auth";
import { validate } from "../middlewares/validate";
import { conflict, expireDue, reader, withBook } from "../services/circulation";

const router = Router();
router.use(authenticate);
router.get("/my", async (req: AuthRequest, res) => {
  await expireDue();
  res.json(await prisma.reservation.findMany({ where: { userId: req.user!.id },
    include: { book: true }, orderBy: { requestedAt: "desc" } }));
});
router.get("/", authorize(Role.ADMIN, Role.FACULTY), async (_req, res) => {
  await expireDue();
  res.json(await prisma.reservation.findMany({ include: { user: reader, book: true },
    orderBy: [{status: "asc"}, {requestedAt: "asc"}] }));
});
router.post("/", validate(z.object({bookId: z.string().min(5)})), async (req: AuthRequest, res) => {
  const userId = req.user!.id, bookId: string = req.body.bookId;
  res.status(201).json(await withBook(bookId, async (tx, _available, waiting) => {
    if (waiting.some(row => row.userId === userId)) conflict("Already in this queue");
    if (await tx.transaction.findFirst({where: {userId, bookId, type: "ISSUE", returnedAt: null}}))
      conflict("Already borrowed");
    return tx.reservation.create({ data: { userId, bookId, queuePosition: waiting.length + 1 },
      include: { book: true } });
  }));
});
router.post("/:id/:action", async (req: AuthRequest, res) => {
  const id = String(req.params.id), action = String(req.params.action);
  const row = await prisma.reservation.findUnique({ where: { id } });
  if (!row || !["approve","reject","cancel"].includes(action))
    return res.status(404).json({message:"Unknown reservation or action"});
  if (action === "cancel" ? row.userId !== req.user!.id : req.user!.role === "STUDENT")
    return res.status(403).json({message:"Forbidden"});
  await expireDue();
  return res.json(await withBook(row.bookId, async (tx, available, waiting) => {
    const current = waiting.find(r => r.id === id);
    if (!current || (action !== "cancel" && current.status !== "PENDING"))
      conflict("Reservation is no longer pending");
    if (action === "approve" && waiting.findIndex(r => r.id === id) >= available)
      conflict("Earlier readers have priority or no copy is free");
    return tx.reservation.update({ where: { id }, data: {
      status: action === "approve" ? "APPROVED" : action === "reject" ? "REJECTED" : "CANCELLED",
      expiresAt: action === "approve" ? new Date(Date.now() + 48 * 3600000) : null,
    }, include: { book: true } });
  }));
});
export default router;
