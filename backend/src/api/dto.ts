import {
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class AnalyzeTopologyDto {
  @IsString()
  @MinLength(2)
  topologyId!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  appliedPatchIds?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(32000)
  customPolicyRaw?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  customPrincipalName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  customTargetCrownJewelId?: string;
}

export class ParsePolicyDto {
  @IsString()
  @MinLength(5)
  @MaxLength(32000)
  rawPolicy!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  principalName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  targetCrownJewelId?: string;
}

export class CreateSnapshotDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsString()
  @MinLength(2)
  topologyId!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  appliedPatchIds?: string[];
}
