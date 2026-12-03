import { Module } from "@nestjs/common";
import { MeshGuardController } from "./api/controllers";
import { MeshGuardService } from "./api/meshguard.service";

@Module({
  controllers: [MeshGuardController],
  providers: [MeshGuardService],
})
export class AppModule {}
