import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../enums/role.enum';
import { RolesGuard } from './roles.guard';

function ctx(user: unknown): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const guard = new RolesGuard(reflector as unknown as Reflector);

  beforeEach(() => reflector.getAllAndOverride.mockReset());

  it('laisse passer une route publique', () => {
    reflector.getAllAndOverride.mockReturnValueOnce(true);
    expect(guard.canActivate(ctx(undefined))).toBe(true);
  });

  it('laisse passer si aucun rôle requis', () => {
    reflector.getAllAndOverride.mockReturnValueOnce(false).mockReturnValueOnce(undefined);
    expect(guard.canActivate(ctx({ role: Role.USER }))).toBe(true);
  });

  it('accepte un rôle autorisé', () => {
    reflector.getAllAndOverride.mockReturnValueOnce(false).mockReturnValueOnce([Role.ADMIN, Role.MANAGER]);
    expect(guard.canActivate(ctx({ role: Role.MANAGER }))).toBe(true);
  });

  it('refuse (403) un rôle non autorisé', () => {
    reflector.getAllAndOverride.mockReturnValueOnce(false).mockReturnValueOnce([Role.ADMIN]);
    expect(() => guard.canActivate(ctx({ role: Role.USER }))).toThrow(ForbiddenException);
  });
});
