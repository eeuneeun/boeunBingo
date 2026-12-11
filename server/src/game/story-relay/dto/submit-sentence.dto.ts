import {
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class SubmitSentenceDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  roomId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(500)
  sentence!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(50)
  selectedWord!: string;

  @IsOptional()
  @IsBoolean()
  claimEnding?: boolean;
}
