import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { Paginated, SortOrder, toPaginated } from '../common/dto/pagination-query.dto';
import { Role } from '../common/enums/role.enum';
import { Specialty } from '../common/enums/specialty.enum';
import { User } from '../users/schemas/user.schema';
import { UsersService } from '../users/users.service';
import {
  AssignTicketDto,
  ChangeTicketStatusDto,
  CreateTicketDto,
  OpenMatchQueryDto,
  RejectTicketDto,
  ReopenTicketDto,
  TicketsQueryDto,
  UpdateTicketDto,
} from './dto/ticket.dto';
import { Counter, CounterDocument } from './schemas/counter.schema';
import { TicketHistory, TicketHistoryDocument } from './schemas/ticket-history.schema';
import { Ticket, TicketDocument, TicketStatus } from './schemas/ticket.schema';
import {
  assertValidStatusTransition,
  calculatePriority,
  computeSlaDueAt,
  formatTicketReference,
  PriorityBreakdown,
  RankedTechnician,
  rankTechnicians,
} from './utils/ticket-rules';

const OPEN_STATUSES: TicketStatus[] = [
  TicketStatus.OPEN,
  TicketStatus.ASSIGNED,
  TicketStatus.IN_PROGRESS,
];

const SORT_WHITELIST = new Set(['createdAt', 'updatedAt', 'priorityScore', 'dueAt', 'status', 'reference']);

@Injectable()
export class TicketsService {
  constructor(
    @InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>,
    @InjectModel(TicketHistory.name) private readonly historyModel: Model<TicketHistoryDocument>,
    @InjectModel(Counter.name) private readonly counterModel: Model<CounterDocument>,
    private readonly usersService: UsersService,
  ) {}

  private async nextReference(): Promise<string> {
    const year = new Date().getFullYear();
    const counter = await this.counterModel.findOneAndUpdate(
      { _id: `ticket-${year}` },
      { $inc: { seq: 1 } },
      { new: true, upsert: true },
    );
    return formatTicketReference(year, counter.seq);
  }

  private async recordHistory(
    ticketId: Types.ObjectId,
    fromStatus: TicketStatus | null,
    toStatus: TicketStatus,
    changedById: string,
    reason?: string | null,
  ): Promise<void> {
    await this.historyModel.create({
      ticketId,
      fromStatus,
      toStatus,
      changedById: new Types.ObjectId(changedById),
      reason: reason ?? null,
    });
  }

  private assertCanRead(ticket: TicketDocument, user: User): void {
    if (user.role === Role.ADMIN || user.role === Role.MANAGER) return;
    if (user.role === Role.USER && ticket.authorId.toString() === user.id) return;
    if (user.role === Role.TECHNICIAN && ticket.technicianId?.toString() === user.id) return;
    throw new ForbiddenException('Accès refusé à ce ticket');
  }

  async create(dto: CreateTicketDto, user: User): Promise<{ ticket: TicketDocument; priorityBreakdown: PriorityBreakdown }> {
    const roomObjectId = new Types.ObjectId(dto.roomId);
    const categoryObjectId = new Types.ObjectId(dto.categoryId);

    // Détection automatique d'un doublon ouvert sur la même salle + catégorie
    let duplicateParent: TicketDocument | null = null;
    if (dto.duplicateOfId) {
      duplicateParent = await this.ticketModel.findById(dto.duplicateOfId);
      if (!duplicateParent) {
        throw new NotFoundException('Ticket de référence (doublon) introuvable');
      }
    } else {
      duplicateParent = await this.ticketModel
        .findOne({
          roomId: roomObjectId,
          categoryId: categoryObjectId,
          status: { $in: OPEN_STATUSES },
          duplicateOfId: null,
        })
        .sort({ createdAt: 1 });
    }

    const similarReportsCount = duplicateParent ? duplicateParent.similarReportsCount + 1 : 0;
    const priorityBreakdown = calculatePriority({
      baseSeverity: dto.baseSeverity,
      roomCriticality: dto.roomCriticality,
      equipmentIsCritical: dto.equipmentIsCritical,
      similarReportsCount,
      keywordsText: `${dto.title} ${dto.description}`,
    });

    const now = new Date();
    const reference = await this.nextReference();
    const dueAt = computeSlaDueAt(now, priorityBreakdown.priority);

    const ticket = await this.ticketModel.create({
      reference,
      title: dto.title.trim(),
      description: dto.description.trim(),
      status: TicketStatus.OPEN,
      priority: priorityBreakdown.priority,
      priorityScore: priorityBreakdown.totalScore,
      dueAt,
      isOverdue: false,
      authorId: new Types.ObjectId(user.id),
      categoryId: categoryObjectId,
      roomId: roomObjectId,
      equipmentId: dto.equipmentId ? new Types.ObjectId(dto.equipmentId) : null,
      duplicateOfId: duplicateParent ? duplicateParent._id : null,
      similarReportsCount: 0,
    });

    if (duplicateParent) {
      await this.ticketModel.updateOne(
        { _id: duplicateParent._id },
        { $inc: { similarReportsCount: 1 } },
      );
    }

    await this.recordHistory(
      ticket._id,
      null,
      TicketStatus.OPEN,
      user.id,
      duplicateParent ? `Signalé comme doublon de ${duplicateParent.reference}` : 'Création du ticket',
    );

    return { ticket, priorityBreakdown };
  }

  async findOpenMatch(query: OpenMatchQueryDto): Promise<TicketDocument[]> {
    return this.ticketModel
      .find({
        roomId: new Types.ObjectId(query.roomId),
        categoryId: new Types.ObjectId(query.categoryId),
        status: { $in: OPEN_STATUSES },
      })
      .sort({ createdAt: -1 })
      .limit(10)
      .exec();
  }

  async findAll(query: TicketsQueryDto, user: User): Promise<Paginated<TicketDocument>> {
    const filter: FilterQuery<TicketDocument> = {};

    // Cloisonnement par rôle
    if (user.role === Role.USER) {
      filter.authorId = new Types.ObjectId(user.id);
    } else if (user.role === Role.TECHNICIAN) {
      filter.technicianId = new Types.ObjectId(user.id);
    }

    if (query.status) filter.status = query.status;
    if (query.priority) filter.priority = query.priority;
    if (query.categoryId) filter.categoryId = new Types.ObjectId(query.categoryId);
    if (query.roomId) filter.roomId = new Types.ObjectId(query.roomId);
    if (query.equipmentId) filter.equipmentId = new Types.ObjectId(query.equipmentId);
    if (query.authorId && (user.role === Role.ADMIN || user.role === Role.MANAGER)) {
      filter.authorId = new Types.ObjectId(query.authorId);
    }
    if (query.technicianId && (user.role === Role.ADMIN || user.role === Role.MANAGER)) {
      filter.technicianId = new Types.ObjectId(query.technicianId);
    }
    if (query.overdue !== undefined) filter.isOverdue = query.overdue;

    if (query.search?.trim()) {
      const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ reference: regex }, { title: regex }, { description: regex }];
    }

    const sortField = query.sortBy && SORT_WHITELIST.has(query.sortBy) ? query.sortBy : 'createdAt';
    const sortDir = query.order === SortOrder.ASC ? 1 : -1;
    const skip = (query.page - 1) * query.limit;

    const [data, total] = await Promise.all([
      this.ticketModel
        .find(filter)
        .sort({ [sortField]: sortDir })
        .skip(skip)
        .limit(query.limit)
        .exec(),
      this.ticketModel.countDocuments(filter).exec(),
    ]);

    return toPaginated(data, total, query.page, query.limit);
  }

  async findOne(id: string, user: User): Promise<{ ticket: TicketDocument; priorityBreakdown: PriorityBreakdown }> {
    const ticket = await this.ticketModel.findById(id).exec();
    if (!ticket) {
      throw new NotFoundException('Ticket introuvable');
    }
    this.assertCanRead(ticket, user);

    const priorityBreakdown = calculatePriority({
      similarReportsCount: ticket.similarReportsCount,
      keywordsText: `${ticket.title} ${ticket.description}`,
    });

    return { ticket, priorityBreakdown };
  }

  async update(id: string, dto: UpdateTicketDto, user: User): Promise<TicketDocument> {
    const ticket = await this.ticketModel.findById(id).exec();
    if (!ticket) {
      throw new NotFoundException('Ticket introuvable');
    }

    const isPrivileged = user.role === Role.ADMIN || user.role === Role.MANAGER;
    const isAuthor = ticket.authorId.toString() === user.id;
    if (!isPrivileged && !(isAuthor && ticket.status === TicketStatus.OPEN)) {
      throw new ForbiddenException('Modification autorisée uniquement pour le responsable ou l’auteur d’un ticket OPEN');
    }

    if (dto.title !== undefined) ticket.title = dto.title.trim();
    if (dto.description !== undefined) ticket.description = dto.description.trim();
    if (dto.categoryId !== undefined) ticket.categoryId = new Types.ObjectId(dto.categoryId);
    if (dto.roomId !== undefined) ticket.roomId = new Types.ObjectId(dto.roomId);
    if (dto.equipmentId !== undefined) {
      ticket.equipmentId = dto.equipmentId ? new Types.ObjectId(dto.equipmentId) : null;
    }

    return ticket.save();
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const deleted = await this.ticketModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new NotFoundException('Ticket introuvable');
    }
    await this.historyModel.deleteMany({ ticketId: deleted._id }).exec();
    return { deleted: true, id };
  }

  async suggestTechnicians(id: string, requiredSpecialty?: Specialty): Promise<RankedTechnician[]> {
    const ticket = await this.ticketModel.findById(id).exec();
    if (!ticket) {
      throw new NotFoundException('Ticket introuvable');
    }

    const techniciansPage = await this.usersService.findAll({
      page: 1,
      limit: 100,
      order: SortOrder.ASC,
      role: Role.TECHNICIAN,
      isActive: true,
    });

    const techIds = techniciansPage.data.map((t) => new Types.ObjectId(t.id));
    const workloads = await this.ticketModel.aggregate<{ _id: Types.ObjectId; count: number }>([
      {
        $match: {
          technicianId: { $in: techIds },
          status: { $in: [TicketStatus.ASSIGNED, TicketStatus.IN_PROGRESS] },
        },
      },
      { $group: { _id: '$technicianId', count: { $sum: 1 } } },
    ]);

    const workloadMap = new Map<string, number>(
      workloads.map((w) => [w._id.toString(), w.count]),
    );

    const candidates = techniciansPage.data.map((t) => ({
      id: t.id,
      firstName: t.firstName,
      lastName: t.lastName,
      email: t.email,
      specialty: t.specialty,
      openTicketsCount: workloadMap.get(t.id) ?? 0,
    }));

    return rankTechnicians(candidates, requiredSpecialty ?? null);
  }

  async assign(id: string, dto: AssignTicketDto, user: User): Promise<TicketDocument> {
    const ticket = await this.ticketModel.findById(id).exec();
    if (!ticket) {
      throw new NotFoundException('Ticket introuvable');
    }

    assertValidStatusTransition(ticket.status, TicketStatus.ASSIGNED, user.role);

    const technician = await this.usersService.findById(dto.technicianId);
    if (!technician || technician.role !== Role.TECHNICIAN || !technician.isActive) {
      throw new BadRequestException('L’utilisateur sélectionné n’est pas un technicien actif');
    }

    const fromStatus = ticket.status;
    ticket.technicianId = new Types.ObjectId(technician.id);
    ticket.status = TicketStatus.ASSIGNED;
    await ticket.save();

    await this.recordHistory(
      ticket._id,
      fromStatus,
      TicketStatus.ASSIGNED,
      user.id,
      dto.reason ?? `Affecté à ${technician.firstName} ${technician.lastName}`,
    );

    return ticket;
  }

  async changeStatus(id: string, dto: ChangeTicketStatusDto, user: User): Promise<TicketDocument> {
    const ticket = await this.ticketModel.findById(id).exec();
    if (!ticket) {
      throw new NotFoundException('Ticket introuvable');
    }

    if (user.role === Role.TECHNICIAN && ticket.technicianId?.toString() !== user.id) {
      throw new ForbiddenException('Vous ne pouvez modifier que les tickets qui vous sont affectés');
    }

    assertValidStatusTransition(ticket.status, dto.status, user.role);

    const fromStatus = ticket.status;
    ticket.status = dto.status;

    if (dto.status === TicketStatus.RESOLVED) {
      ticket.resolvedAt = new Date();
    } else if (dto.status === TicketStatus.CLOSED) {
      ticket.closedAt = new Date();
    }

    await ticket.save();
    await this.recordHistory(ticket._id, fromStatus, dto.status, user.id, dto.reason);

    return ticket;
  }

  async reject(id: string, dto: RejectTicketDto, user: User): Promise<TicketDocument> {
    const ticket = await this.ticketModel.findById(id).exec();
    if (!ticket) {
      throw new NotFoundException('Ticket introuvable');
    }

    assertValidStatusTransition(ticket.status, TicketStatus.REJECTED, user.role);

    const fromStatus = ticket.status;
    ticket.status = TicketStatus.REJECTED;
    await ticket.save();

    await this.recordHistory(ticket._id, fromStatus, TicketStatus.REJECTED, user.id, dto.reason);
    return ticket;
  }

  async close(id: string, user: User): Promise<TicketDocument> {
    const ticket = await this.ticketModel.findById(id).exec();
    if (!ticket) {
      throw new NotFoundException('Ticket introuvable');
    }

    const isPrivileged = user.role === Role.MANAGER || user.role === Role.ADMIN;
    const isAuthor = ticket.authorId.toString() === user.id;
    if (!isPrivileged && !isAuthor) {
      throw new ForbiddenException('Seul un responsable, administrateur ou l’auteur peut clôturer ce ticket');
    }

    assertValidStatusTransition(ticket.status, TicketStatus.CLOSED, user.role);

    const fromStatus = ticket.status;
    ticket.status = TicketStatus.CLOSED;
    ticket.closedAt = new Date();
    await ticket.save();

    await this.recordHistory(ticket._id, fromStatus, TicketStatus.CLOSED, user.id, 'Ticket clôturé');
    return ticket;
  }

  async reopen(id: string, dto: ReopenTicketDto, user: User): Promise<TicketDocument> {
    const ticket = await this.ticketModel.findById(id).exec();
    if (!ticket) {
      throw new NotFoundException('Ticket introuvable');
    }

    const isPrivileged = user.role === Role.MANAGER || user.role === Role.ADMIN;
    const isAuthor = ticket.authorId.toString() === user.id;
    if (!isPrivileged && !isAuthor) {
      throw new ForbiddenException('Seul un responsable, administrateur ou l’auteur peut réouvrir ce ticket');
    }

    assertValidStatusTransition(ticket.status, TicketStatus.OPEN, user.role);

    const fromStatus = ticket.status;
    ticket.status = TicketStatus.OPEN;
    ticket.resolvedAt = null;
    ticket.closedAt = null;
    await ticket.save();

    await this.recordHistory(ticket._id, fromStatus, TicketStatus.OPEN, user.id, dto.reason ?? 'Ticket réouvert');
    return ticket;
  }

  async getHistory(id: string, user: User): Promise<TicketHistoryDocument[]> {
    const ticket = await this.ticketModel.findById(id).exec();
    if (!ticket) {
      throw new NotFoundException('Ticket introuvable');
    }
    this.assertCanRead(ticket, user);

    return this.historyModel.find({ ticketId: ticket._id }).sort({ createdAt: 1 }).exec();
  }
}
