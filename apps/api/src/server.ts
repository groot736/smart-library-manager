import jwt from "jsonwebtoken";
import { createServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { env } from "./config/env";
import { prisma } from "./lib/prisma";
import { app } from "./app";
import { ensureDemoData } from "./services/bootstrap.service";

const server = createServer(app);

const io = new SocketIOServer(server, {
  cors: { origin: env.APP_BASE_URL },
});

io.use(async (socket, next) => {
  try {
    const data = jwt.verify(socket.handshake.auth.token, env.JWT_SECRET) as { id: string };
    const user = await prisma.user.findUniqueOrThrow({where:{id:data.id},select:{name:true,role:true}});
    socket.data.name = user.name;
    if (user.role === "ADMIN") await socket.join("staff");
    next();
  } catch { next(new Error("Sign in again")); }
});

io.on("connection", (socket) => {
  socket.emit("system", { message: "Connected to UniLib realtime channel" });

  socket.on("join-branch", (branch: string) => {
    socket.join(`branch:${branch}`);
  });

  socket.on("reading-room:join", (payload: { roomId: string; userName: string }) => {
    if (!payload?.roomId) return;
    socket.join(`reading-room:${payload.roomId}`);
    io.to(`reading-room:${payload.roomId}`).emit("reading-room:system", {
      roomId: payload.roomId,
      message: `${socket.data.name} joined the room`,
      at: new Date().toISOString(),
    });
  });

  socket.on("reading-room:message", (payload: { roomId: string; userName: string; message: string }) => {
    if (!socket.rooms.has(`reading-room:${payload?.roomId}`) || typeof payload?.message !== "string" || payload.message.length > 2000) return;
    io.to(`reading-room:${payload.roomId}`).emit("reading-room:message", {
      userName: socket.data.name,
      message: payload.message,
      at: new Date().toISOString(),
    });
  });

  socket.on("reading-room:highlight", (payload: { roomId: string; userName: string; highlight: string }) => {
    if (!socket.rooms.has(`reading-room:${payload?.roomId}`) || typeof payload?.highlight !== "string" || payload.highlight.length > 2000) return;
    io.to(`reading-room:${payload.roomId}`).emit("reading-room:highlight", {
      userName: socket.data.name,
      highlight: payload.highlight,
      at: new Date().toISOString(),
    });
  });
});

const port = Number(env.PORT);

const startServer = async () => {
  await prisma.$connect();
  if (process.env.SEED_CATALOG === "true") {
    await ensureDemoData();
    console.log("Demo data ensured");

  }

  server.listen(port, () => {
    console.log(`API running at http://localhost:${port}`);
  });
};

startServer().catch((err) => {
  console.error("Server startup failed", err);
  process.exit(1);
});

const captureRealtimeStats = async () => {
  const mostIssued = await prisma.transaction.groupBy({
    by: ["bookId"],
    where: { type: "ISSUE" },
    _count: true,
    orderBy: { _count: { bookId: "desc" } },
    take: 5,
  });

  io.to("staff").emit("analytics:update", { mostIssued, timestamp: new Date().toISOString() });
};

setInterval(() => {
  captureRealtimeStats().catch((err) => console.error("Analytics push failed", err));
}, 30_000);
