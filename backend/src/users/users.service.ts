import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { FilterQuery, Model, Types } from 'mongoose';
import { Paginated, SortOrder, toPaginated } from '../common/dto/pagination-query.dto';
import { Role } from '../common/enums/role.enum';
import { Specialty } from '../common/enums/specialty.enum';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UsersQueryDto } from './dto/users-query.dto';
import { User, UserDocument } from './schemas/user.schema';

export interface CreateUserInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role?: Role;
  specialty?: Specialty | null;
}

const SORTABLE_FIELDS = ['createdAt', 'email', 'firstName', 'lastName', 'role'];

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly config: ConfigService,
  ) {}

  /** Crée le compte ADMIN initial (variables ADMIN_EMAIL / ADMIN_PASSWORD) s'il n'existe pas. */
  async onModuleInit() {
    const email = this.config.get<string>('ADMIN_EMAIL');
    const password = this.config.get<string>('ADMIN_PASSWORD');
    if (!email || !password) return;
    if (await this.findByEmail(email)) return;
    await this.create({ email, password, firstName: 'Admin', lastName: 'FixIt', role: Role.ADMIN });
    this.logger.log(`Compte administrateur initial créé : ${email}`);
  }

  async create(input: CreateUserInput): Promise<UserDocument> {
    const email = input.email.trim().toLowerCase();
    const role = input.role ?? Role.USER;
    if (role === Role.TECHNICIAN && !input.specialty) {
      throw new BadRequestException('Une spécialité est obligatoire pour un technicien');
    }
    if (await this.findByEmail(email)) {
      throw new ConflictException('Un compte existe déjà avec cet e-mail');
    }
    const rounds = this.config.get<number>('BCRYPT_ROUNDS', 10);
    const created = await this.userModel.create({
      email,
      passwordHash: await bcrypt.hash(input.password, rounds),
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      role,
      specialty: role === Role.TECHNICIAN ? input.specialty ?? null : null,
    });
    return this.findById(created.id);
  }

  findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.trim().toLowerCase() }).exec();
  }

  /** Charge aussi passwordHash (exclu par défaut) pour la vérification du mot de passe. */
  findByEmailWithSecrets(email: string): Promise<UserDocument | null> {
    return this.userModel
      .findOne({ email: email.trim().toLowerCase() })
      .select('+passwordHash +refreshTokenHash')
      .exec();
  }

  findByIdWithRefreshHash(id: string): Promise<UserDocument | null> {
    if (!Types.ObjectId.isValid(id)) return Promise.resolve(null);
    return this.userModel.findById(id).select('+refreshTokenHash').exec();
  }

  async findById(id: string): Promise<UserDocument> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Utilisateur introuvable');
    }
    const user = await this.userModel.findById(id).exec();
    if (!user) throw new NotFoundException('Utilisateur introuvable');
    return user;
  }

  async findAll(query: UsersQueryDto): Promise<Paginated<UserDocument>> {
    const { page, limit, search, role, specialty, isActive, order } = query;
    const sortBy =
      query.sortBy && SORTABLE_FIELDS.includes(query.sortBy) ? query.sortBy : 'createdAt';
    const sortDir = order === SortOrder.ASC ? 1 : -1;

    const filter: FilterQuery<UserDocument> = {};
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { email: { $regex: escaped, $options: 'i' } },
        { firstName: { $regex: escaped, $options: 'i' } },
        { lastName: { $regex: escaped, $options: 'i' } },
      ];
    }
    if (role) filter.role = role;
    if (specialty) filter.specialty = specialty;
    if (isActive !== undefined) filter.isActive = isActive;

    const [data, total] = await Promise.all([
      this.userModel
        .find(filter)
        .sort({ [sortBy]: sortDir })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.userModel.countDocuments(filter).exec(),
    ]);
    return toPaginated(data, total, page, limit);
  }

  async updateProfile(id: string, dto: UpdateProfileDto): Promise<UserDocument> {
    const user = await this.findById(id);
    if (dto.firstName !== undefined) user.firstName = dto.firstName.trim();
    if (dto.lastName !== undefined) user.lastName = dto.lastName.trim();
    return user.save();
  }

  async updateRole(id: string, dto: UpdateRoleDto): Promise<UserDocument> {
    if (dto.role === Role.TECHNICIAN && !dto.specialty) {
      throw new BadRequestException('Une spécialité est obligatoire pour un technicien');
    }
    const user = await this.findById(id);
    user.role = dto.role;
    user.specialty = dto.role === Role.TECHNICIAN ? dto.specialty! : null;
    return user.save();
  }

  async updateStatus(id: string, isActive: boolean, currentUserId: string): Promise<UserDocument> {
    if (id === currentUserId && !isActive) {
      throw new BadRequestException('Vous ne pouvez pas désactiver votre propre compte');
    }
    const user = await this.findById(id);
    user.isActive = isActive;
    if (!isActive) user.refreshTokenHash = null; // coupe les sessions existantes
    return user.save();
  }

  async remove(id: string, currentUserId: string): Promise<void> {
    if (id === currentUserId) {
      throw new BadRequestException('Vous ne pouvez pas supprimer votre propre compte');
    }
    const user = await this.findById(id);
    await user.deleteOne();
  }

  async setRefreshTokenHash(id: string, hash: string | null): Promise<void> {
    if (!Types.ObjectId.isValid(id)) return;
    await this.userModel.updateOne({ _id: id }, { $set: { refreshTokenHash: hash } }).exec();
  }
}
