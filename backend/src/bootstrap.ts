import "reflect-metadata";
import fs from "node:fs";
import path from "node:path";
import { Logger, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter } from "@nestjs/platform-express";
import express, { Express, Request, Response } from "express";
import { AppModule } from "./app.module";

export async function createConfiguredExpressApp(
  serveStaticFrontend = false,
): Promise<{
  expressApp: Express;
  close: () => Promise<void>;
}> {
  const expressApp = express();
  const app = await NestFactory.create(
    AppModule,
    new ExpressAdapter(expressApp),
    {
      logger: ["error", "warn", "log"],
    },
  );

  const corsOrigins = (
    process.env.MESHGUARD_CORS_ORIGINS ??
    "http://localhost:5173,http://localhost:4000"
  )
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: process.env.NODE_ENV === "production" ? true : corsOrigins,
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    credentials: false,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  if (serveStaticFrontend) {
    const distDir = path.resolve(process.cwd(), "frontend", "dist");
    if (fs.existsSync(distDir)) {
      expressApp.use(express.static(distDir));
      expressApp.get(/^(?!\/api).*/, (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  await app.init();
  Logger.log("MeshGuard NestJS core initialized", "Bootstrap");

  return {
    expressApp,
    close: () => app.close(),
  };
}
