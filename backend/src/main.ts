import { Logger } from "@nestjs/common";
import { createConfiguredExpressApp } from "./bootstrap";

async function startServer(): Promise<void> {
  const port = Number(process.env.PORT ?? 4000);
  const { expressApp } = await createConfiguredExpressApp(true);

  expressApp.listen(port, "0.0.0.0", () => {
    Logger.log(
      `MeshGuard API & UI running on http://localhost:${port}`,
      "Server",
    );
  });
}

void startServer();
