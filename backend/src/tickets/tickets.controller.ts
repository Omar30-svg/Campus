import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { User } from '../users/schemas/user.schema';
import {
  AssignTicketDto,
  ChangeTicketStatusDto,
  CreateTicketDto,
  OpenMatchQueryDto,
  RejectTicketDto,
  ReopenTicketDto,
  SuggestTechnicianQueryDto,
  TicketsQueryDto,
  UpdateTicketDto,
} from './dto/ticket.dto';
import { TicketsService } from './tickets.service';

@ApiTags('Tickets')
@ApiBearerAuth()
@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Post()
  @Roles(Role.USER, Role.MANAGER, Role.ADMIN)
  @ApiOperation({ summary: 'Créer un ticket avec calcul automatique de priorité, SLA et détection de doublon' })
  create(@Body() dto: CreateTicketDto, @CurrentUser() user: User) {
    return this.ticketsService.create(dto, user);
  }

  @Get('open-match')
  @ApiOperation({ summary: 'Rechercher les tickets ouverts similaires (fonction "Moi aussi")' })
  findOpenMatch(@Query() query: OpenMatchQueryDto) {
    return this.ticketsService.findOpenMatch(query);
  }

  @Get()
  @ApiOperation({ summary: 'Lister les tickets avec recherche, filtres, tri et pagination' })
  findAll(@Query() query: TicketsQueryDto, @CurrentUser() user: User) {
    return this.ticketsService.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Récupérer un ticket avec le détail de son score de priorité' })
  findOne(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser() user: User) {
    return this.ticketsService.findOne(id, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Modifier un ticket (auteur si OPEN, responsable ou admin)' })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateTicketDto,
    @CurrentUser() user: User,
  ) {
    return this.ticketsService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Supprimer un ticket (ADMIN)' })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.ticketsService.remove(id);
  }

  @Get(':id/suggest-technician')
  @Roles(Role.MANAGER, Role.ADMIN)
  @ApiOperation({ summary: 'Suggérer les meilleurs techniciens selon spécialité et charge' })
  suggestTechnician(
    @Param('id', ParseObjectIdPipe) id: string,
    @Query() query: SuggestTechnicianQueryDto,
  ) {
    return this.ticketsService.suggestTechnicians(id, query.specialty);
  }

  @Patch(':id/assign')
  @Roles(Role.MANAGER, Role.ADMIN)
  @ApiOperation({ summary: 'Affecter un ticket à un technicien' })
  assign(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: AssignTicketDto,
    @CurrentUser() user: User,
  ) {
    return this.ticketsService.assign(id, dto, user);
  }

  @Patch(':id/status')
  @Roles(Role.TECHNICIAN, Role.MANAGER, Role.ADMIN)
  @ApiOperation({ summary: 'Changer le statut d’un ticket selon le workflow' })
  changeStatus(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ChangeTicketStatusDto,
    @CurrentUser() user: User,
  ) {
    return this.ticketsService.changeStatus(id, dto, user);
  }

  @Patch(':id/reject')
  @Roles(Role.MANAGER, Role.ADMIN)
  @ApiOperation({ summary: 'Rejeter un ticket avec justification' })
  reject(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: RejectTicketDto,
    @CurrentUser() user: User,
  ) {
    return this.ticketsService.reject(id, dto, user);
  }

  @Patch(':id/close')
  @ApiOperation({ summary: 'Clôturer un ticket résolu (auteur, responsable ou admin)' })
  close(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser() user: User) {
    return this.ticketsService.close(id, user);
  }

  @Patch(':id/reopen')
  @ApiOperation({ summary: 'Réouvrir un ticket résolu, clôturé ou rejeté' })
  reopen(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ReopenTicketDto,
    @CurrentUser() user: User,
  ) {
    return this.ticketsService.reopen(id, dto, user);
  }

  @Get(':id/history')
  @ApiOperation({ summary: 'Consulter l’historique immuable des statuts d’un ticket' })
  getHistory(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser() user: User) {
    return this.ticketsService.getHistory(id, user);
  }
}
