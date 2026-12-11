import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class JoinRoomDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  roomId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  nickname?: string;
}
