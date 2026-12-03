import type { Request, Response } from "express";
import type { Express } from "express";
import { createConfiguredExpressApp } from "../backend/src/bootstrap";

let cachedHandler: Express | null = null;

export default async function handler(
  req: Request,
  res: Response,
): Promise<void> {
  if (!cachedHandler) {
    const { expressApp } = await createConfiguredExpressApp(false);
    cachedHandler = expressApp;
  }
  cachedHandler(req, res);
}
