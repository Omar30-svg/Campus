import { IsEmail, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: '' })
  @IsEmail({}, { message: 'E-mail invalide' })
  email!: string;

  @ApiProperty({ example: '', minLength: 1 })
  @IsString()
  @MinLength(1)
  password!: string;
}
