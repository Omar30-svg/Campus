import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Role } from '../common/enums/role.enum';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const secrets = { JWT_SECRET: 'access-secret-1234567', JWT_REFRESH_SECRET: 'refresh-secret-1234567', BCRYPT_ROUNDS: 4 } as Record<string, unknown>;
  const config = {
    get: (k: string, d?: unknown) => secrets[k] ?? d,
    getOrThrow: (k: string) => secrets[k],
  } as unknown as ConfigService;
  const jwt = new JwtService({});

  let users: jest.Mocked<Pick<UsersService, 'create' | 'findByEmailWithSecrets' | 'findById' | 'findByIdWithRefreshHash' | 'setRefreshTokenHash'>>;
  let service: AuthService;
  const user = { id: 'u1', email: 'a@b.tn', role: Role.USER, isActive: true } as never;

  beforeEach(() => {
    users = {
      create: jest.fn(),
      findByEmailWithSecrets: jest.fn(),
      findById: jest.fn(),
      findByIdWithRefreshHash: jest.fn(),
      setRefreshTokenHash: jest.fn(),
    };
    service = new AuthService(users as unknown as UsersService, jwt, config);
  });

  it("register : force le rôle USER et retourne deux tokens", async () => {
    users.create.mockResolvedValue(user);
    const res = await service.register({ email: 'a@b.tn', password: 'Passw0rd!', firstName: 'A', lastName: 'B' });
    expect(users.create).toHaveBeenCalledWith(expect.not.objectContaining({ role: expect.anything() }));
    expect(res.accessToken).toBeDefined();
    expect(res.refreshToken).toBeDefined();
    expect(users.setRefreshTokenHash).toHaveBeenCalledWith('u1', expect.any(String));
  });

  it('login : mot de passe faux -> 401', async () => {
    users.findByEmailWithSecrets.mockResolvedValue({ ...(user as object), passwordHash: await bcrypt.hash('autre', 4) } as never);
    await expect(service.login({ email: 'a@b.tn', password: 'Mauvais1' })).rejects.toThrow(UnauthorizedException);
  });

  it('login : e-mail inconnu -> même 401 (pas de fuite)', async () => {
    users.findByEmailWithSecrets.mockResolvedValue(null);
    await expect(service.login({ email: 'x@y.tn', password: 'Peu importe1' })).rejects.toThrow('E-mail ou mot de passe incorrect');
  });

  it('login : compte désactivé -> 401', async () => {
    users.findByEmailWithSecrets.mockResolvedValue({ ...(user as object), isActive: false, passwordHash: await bcrypt.hash('Passw0rd!', 4) } as never);
    await expect(service.login({ email: 'a@b.tn', password: 'Passw0rd!' })).rejects.toThrow('désactivé');
  });

  it('login : identifiants valides -> tokens + profil', async () => {
    users.findByEmailWithSecrets.mockResolvedValue({ ...(user as object), passwordHash: await bcrypt.hash('Passw0rd!', 4) } as never);
    users.findById.mockResolvedValue(user);
    const res = await service.login({ email: 'a@b.tn', password: 'Passw0rd!' });
    expect(res.user).toBe(user);
    expect(res.accessToken).toBeDefined();
  });

  it('refresh : token invalide -> 401', async () => {
    await expect(service.refresh('pas.un.jwt')).rejects.toThrow(UnauthorizedException);
  });

  it('refresh : rotation, puis réutilisation de l\'ancien token -> 401 et session coupée', async () => {
    users.create.mockResolvedValue(user);
    const { refreshToken } = await service.register({ email: 'a@b.tn', password: 'Passw0rd!', firstName: 'A', lastName: 'B' });
    const storedHash = users.setRefreshTokenHash.mock.calls[0][1] as string;

    users.findByIdWithRefreshHash.mockResolvedValue({ ...(user as object), refreshTokenHash: storedHash } as never);
    const rotated = await service.refresh(refreshToken);
    expect(rotated.refreshToken).toBeDefined();

    // Le hash en base est maintenant celui du nouveau token : l'ancien ne correspond plus.
    const newHash = users.setRefreshTokenHash.mock.calls.at(-1)![1] as string;
    users.findByIdWithRefreshHash.mockResolvedValue({ ...(user as object), refreshTokenHash: newHash } as never);
    await expect(service.refresh(refreshToken)).rejects.toThrow(UnauthorizedException);
    expect(users.setRefreshTokenHash).toHaveBeenLastCalledWith('u1', null);
  });

  it('logout : supprime le hash du refresh token', async () => {
    await service.logout('u1');
    expect(users.setRefreshTokenHash).toHaveBeenCalledWith('u1', null);
  });
});
