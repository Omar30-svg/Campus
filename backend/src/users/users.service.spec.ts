import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { Role } from '../common/enums/role.enum';
import { Specialty } from '../common/enums/specialty.enum';
import { User, UserDocument } from './schemas/user.schema';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const id = '507f1f77bcf86cd799439011';
  const config = {
    get: jest.fn((_key: string, defaultValue?: unknown) => defaultValue),
  } as unknown as ConfigService;

  let model: {
    findOne: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
    find: jest.Mock;
    countDocuments: jest.Mock;
    updateOne: jest.Mock;
  };
  let service: UsersService;

  beforeEach(() => {
    model = {
      findOne: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      find: jest.fn(),
      countDocuments: jest.fn(),
      updateOne: jest.fn(),
    };
    service = new UsersService(model as unknown as Model<UserDocument>, config);
  });

  it('crée un utilisateur avec le rôle demandé', async () => {
    model.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
    model.create.mockResolvedValue({ id });
    model.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        id,
        email: 'tech@campus.tn',
        role: Role.TECHNICIAN,
        specialty: Specialty.IT,
      }),
    });

    const result = await service.create({
      email: 'Tech@Campus.tn',
      password: 'Passw0rd!',
      firstName: 'Karim',
      lastName: 'Mansour',
      role: Role.TECHNICIAN,
      specialty: Specialty.IT,
    });

    expect(model.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'tech@campus.tn',
        role: Role.TECHNICIAN,
        specialty: Specialty.IT,
      }),
    );
    expect(result.role).toBe(Role.TECHNICIAN);
  });

  it('refuse un doublon e-mail', async () => {
    model.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue({ id }) });
    await expect(
      service.create({
        email: 'used@campus.tn',
        password: 'Passw0rd!',
        firstName: 'A',
        lastName: 'B',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuse la création TECHNICIAN sans spécialité', async () => {
    await expect(
      service.create({
        email: 'tech@campus.tn',
        password: 'Passw0rd!',
        firstName: 'A',
        lastName: 'B',
        role: Role.TECHNICIAN,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('change le rôle et exige une spécialité pour TECHNICIAN', async () => {
    const user = {
      id,
      role: Role.USER,
      specialty: null,
      save: jest.fn().mockResolvedValue(undefined),
    } as unknown as UserDocument;
    model.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(user) });

    await expect(service.updateRole(id, { role: Role.TECHNICIAN })).rejects.toBeInstanceOf(BadRequestException);
    await service.updateRole(id, { role: Role.TECHNICIAN, specialty: Specialty.NETWORK });
    expect(user.role).toBe(Role.TECHNICIAN);
    expect(user.specialty).toBe(Specialty.NETWORK);
  });

  it('empêche un administrateur de se désactiver', async () => {
    await expect(service.updateStatus(id, false, id)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('désactive un compte et supprime son refresh hash', async () => {
    const user = { id, isActive: true, refreshTokenHash: 'hash', save: jest.fn().mockResolvedValue(undefined) } as unknown as UserDocument;
    model.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(user) });
    await service.updateStatus(id, false, '507f1f77bcf86cd799439012');
    expect(user.isActive).toBe(false);
    expect(user.refreshTokenHash).toBeNull();
  });

  it('retourne NotFoundException pour un identifiant inconnu', async () => {
    model.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
    await expect(service.findById(id)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('retourne une liste paginée', async () => {
    model.find.mockReturnValue({
      sort: () => ({
        skip: () => ({
          limit: () => ({ exec: jest.fn().mockResolvedValue([]) }),
        }),
      }),
    });
    model.countDocuments.mockReturnValue({ exec: jest.fn().mockResolvedValue(0) });

    const result = await service.findAll({ page: 1, limit: 10, order: 'DESC' } as never);
    expect(result.meta).toEqual({ total: 0, page: 1, limit: 10, totalPages: 1 });
  });
});