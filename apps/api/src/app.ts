import path from "node:path";
import { env } from "./config/env";
import { prisma } from "./lib/prisma";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import aiRoutes from "./routes/ai";
import analyticsRoutes from "./routes/analytics";
import authRoutes from "./routes/auth";
import booksRoutes from "./routes/books";
import reservationsRoutes from "./routes/reservations";
import transactionsRoutes from "./routes/transactions";
import usersRoutes from "./routes/users";
import { errorHandler, notFound } from "./middlewares/error";

export const app = express();

app.use(helmet({contentSecurityPolicy:{directives:{
  "img-src":["'self'","data:","https:"], "upgrade-insecure-requests":null
}}}));
app.use(cors({ origin: env.APP_BASE_URL, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.get("/health", async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: "ok", service: "library-api" });
});

app.use("/api/auth", authRoutes);
app.use("/api/books", booksRoutes);
app.use("/api/transactions", transactionsRoutes);
app.use("/api/reservations", reservationsRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/users", usersRoutes);

if (process.env.SERVE_WEB === "true") {
  const root = path.resolve(__dirname, "../../web/dist");
  app.use(express.static(root));
  app.get(/^(?!\/api(?:\/|$)).*/, (_req,res) => res.sendFile(path.join(root, "index.html")));
}
app.use(notFound);
app.use(errorHandler);
