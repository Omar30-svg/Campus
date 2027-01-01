import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { Specialty } from '../../common/enums/specialty.enum';
import { Priority, TicketStatus } from '../schemas/ticket.schema';

export class CreateTicketDto {
  @ApiProperty({ example: 'Projecteur en panne en salle B204' })
  @IsString()
  @IsNotEmpty()
  @MinLength(4)
  @MaxLength(180)
  title: string;

  @ApiProperty({ example: 'Le projecteur ne s’allume plus malgré la vérification de la prise.' })
  @IsString()
  @IsNotEmpty()
  @MinLength(10)
  @MaxLength(5000)
  description: string;

  @ApiProperty({ description: 'Identifiant ObjectId de la catégorie' })
  @IsMongoId()
  categoryId: string;

  @ApiProperty({ description: 'Identifiant ObjectId de la salle' })
  @IsMongoId()
  roomId: string;

  @ApiPropertyOptional({ description: 'Identifiant ObjectId de l’équipement' })
  @IsOptional()
  @IsMongoId()
  equipmentId?: string;

  @ApiPropertyOptional({ description: 'Sévérité de base de la catégorie (1 à 3)', minimum: 1, maximum: 3 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3)
  baseSeverity?: number;

  @ApiPropertyOptional({ description: 'Criticité de la salle (1 à 3)', minimum: 1, maximum: 3 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3)
  roomCriticality?: number;

  @ApiPropertyOptional({ description: 'Indique si l’équipement concerné est critique' })
  @IsOptional()
  @IsBoolean()
  equipmentIsCritical?: boolean;

  @ApiPropertyOptional({ description: 'Ticket ouvert existant à signaler comme doublon ("Moi aussi")' })
  @IsOptional()
  @IsMongoId()
  duplicateOfId?: string;
}

export class UpdateTicketDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(180)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  roomId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  equipmentId?: string | null;
}

export class AssignTicketDto {
  @ApiProperty({ description: 'Identifiant ObjectId du technicien' })
  @IsMongoId()
  technicianId: string;

  @ApiPropertyOptional({ example: 'Affectation selon la spécialité IT' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class ChangeTicketStatusDto {
  @ApiProperty({ enum: TicketStatus })
  @IsEnum(TicketStatus)
  status: TicketStatus;

  @ApiPropertyOptional({ example: 'Diagnostic terminé, remplacement du câble HDMI' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class RejectTicketDto {
  @ApiProperty({ example: 'Demande hors périmètre de maintenance du campus' })
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(1000)
  reason: string;
}

export class ReopenTicketDto {
  @ApiPropertyOptional({ example: 'Le problème est réapparu ce matin' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class OpenMatchQueryDto {
  @ApiProperty()
  @IsMongoId()
  roomId: string;

  @ApiProperty()
  @IsMongoId()
  categoryId: string;
}

export class SuggestTechnicianQueryDto {
  @ApiPropertyOptional({ enum: Specialty })
  @IsOptional()
  @IsEnum(Specialty)
  specialty?: Specialty;
}

export class TicketsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Recherche sur référence, titre ou description' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: TicketStatus })
  @IsOptional()
  @IsEnum(TicketStatus)
  status?: TicketStatus;

  @ApiPropertyOptional({ enum: Priority })
  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  roomId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  equipmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  authorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  technicianId?: string;

  @ApiPropertyOptional({ description: 'Filtrer les tickets en retard SLA' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean()
  overdue?: boolean;
}
