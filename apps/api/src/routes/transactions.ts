import { Role } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authenticate, AuthRequest, authorize } from "../middlewares/auth";
import { validate } from "../middlewares/validate";
import { calculateFine } from "../services/fine.service";
import { conflict, reader, withBook } from "../services/circulation";

const router = Router();
router.use(authenticate);
router.get("/my", async (req: AuthRequest, res) => {
  res.json(await prisma.transaction.findMany({ where: { userId: req.user!.id },
    include: { book: true }, orderBy: { createdAt: "desc" } }));
});
router.get("/", authorize(Role.ADMIN, Role.FACULTY), async (_req, res) => {
  res.json(await prisma.transaction.findMany({ include: { book: true, user: reader },
    orderBy: { createdAt: "desc" } }));
});
router.post("/issue", validate(z.object({
  bookId: z.string().min(5), dueInDays: z.number().int().min(1).max(45).default(14),
})), async (req: AuthRequest, res) => {
  const userId = req.user!.id, bookId: string = req.body.bookId;
  res.status(201).json(await withBook(bookId, async (tx, available, waiting) => {
    if (available <= 0) conflict("No copy available");
    const place = waiting.findIndex(r => r.userId === userId);
    if (place === -1 ? waiting.length >= available : place >= available || waiting[place].status !== "APPROVED")
      conflict("Wait for a reservation approval or a free copy");
    if (await tx.transaction.findFirst({where: {userId, bookId, type:"ISSUE", returnedAt:null}}))
      conflict("You already have this book");
    if (place >= 0) await tx.reservation.update({where:{id:waiting[place].id}, data:{status:"FULFILLED"}});
    await tx.book.update({where:{id:bookId},data:{availableCopies:{decrement:1}}});
    return tx.transaction.create({data:{userId,bookId,type:"ISSUE",issuedAt:new Date(),
      dueDate:new Date(Date.now()+req.body.dueInDays*86400000)},include:{book:true}});
  }));
});

async function changeLoan(id: string, actor: NonNullable<AuthRequest["user"]>, renew: boolean) {
  const initial = await prisma.transaction.findUnique({where:{id}});
  if (!initial || (initial.userId !== actor.id && (actor.role !== Role.ADMIN || renew)))
    return conflict("Unknown loan or access denied");
  return withBook(initial.bookId, async (tx, _available, waiting) => {
    const loan = await tx.transaction.findUnique({where:{id}});
    if (!loan || loan.type !== "ISSUE" || loan.returnedAt || !loan.dueDate || !loan.issuedAt)
      return conflict("Only open loans can be changed");
    const {userId,bookId,issuedAt,dueDate} = loan;
    const now = new Date();
    if (renew) {
      if (waiting.length || dueDate <= now) conflict("Overdue or reserved books cannot be renewed");
      if (await tx.transaction.findFirst({where:{userId,bookId,issuedAt,type:"RENEWAL"}}))
        conflict("Renewal limit reached");
      const extended = new Date(dueDate.getTime()+7*86400000);
      await tx.transaction.update({where:{id},data:{dueDate:extended}});
      return tx.transaction.create({data:{userId,bookId,issuedAt,dueDate:extended,type:"RENEWAL"},include:{book:true}});
    }
    const fineAmount = calculateFine(dueDate, now);
    await tx.transaction.update({where:{id},data:{returnedAt:now}});
    await tx.book.update({where:{id:bookId},data:{availableCopies:{increment:1}}});
    if (fineAmount > 0) await tx.fine.create({data:{userId,transactionId:id,amount:fineAmount,reason:"Late return"}});
    return tx.transaction.create({data:{userId,bookId,issuedAt,dueDate,type:"RETURN",returnedAt:now,fineAmount},include:{book:true}});
  });
}
router.post("/return", validate(z.object({transactionId:z.string().min(5)})), async (req: AuthRequest,res) => {
  res.json(await changeLoan(req.body.transactionId, req.user!, false));
});
router.post("/renew/:id", async (req: AuthRequest,res) => {
  res.json(await changeLoan(String(req.params.id), req.user!, true));
});
export default router;
