import { NextFunction, Request, Response } from "express";

export class HttpError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const notFound = (_req: Request, res: Response) => {
  res.status(404).json({ message: "Route not found" });
};

export const errorHandler = (err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    return res.status(err.statusCode).json({ message: err.message });
  }

  if ("code" in err && ["P2002","P2003"].includes(String(err.code)))
    return res.status(409).json({message:"Record already exists or is in use"});
  if ("code" in err && err.code === "P2025") return res.status(404).json({message:"Record unavailable"});
  console.error(err.name);
  return res.status(500).json({ message: "Internal server error" });
};
