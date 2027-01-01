import { IsEnum, IsOptional } from 'class-validator';
import { Role } from '../../common/enums/role.enum';
import { Specialty } from '../../common/enums/specialty.enum';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateRoleDto {
  @ApiProperty({ enum: Role, example: Role.TECHNICIAN })
  @IsEnum(Role)
  role: Role;

  @ApiPropertyOptional({ enum: Specialty, example: Specialty.IT })
  @IsOptional()
  @IsEnum(Specialty)
  specialty?: Specialty;
}
