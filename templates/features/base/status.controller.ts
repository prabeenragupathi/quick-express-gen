import type { Request, Response } from "express";
import { getStatus } from "../services/status.service.js";

export function statusController(_req: Request, res: Response): void {
  res.json(getStatus());
}
