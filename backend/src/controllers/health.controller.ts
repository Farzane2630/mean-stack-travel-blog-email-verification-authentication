import type { Request, Response } from "express";
import mongoose from "mongoose";

export function createHealthController(
  mode: "mongodb" | "memory-fallback",
  version: string
) {
  return (_req: Request, res: Response): void => {
    const mongooseStates: Record<number, string> = {
      0: "disconnected",
      1: "connected",
      2: "connecting",
      3: "disconnecting",
    };

    const database =
      mode === "memory-fallback"
        ? "memory-fallback"
        : mongooseStates[mongoose.connection.readyState] ?? "unknown";

    res.status(200).json({
      success: true,
      data: {
        status: "ok",
        database,
        uptimeSeconds: Math.round(process.uptime()),
        version,
      },
    });
  };
}
