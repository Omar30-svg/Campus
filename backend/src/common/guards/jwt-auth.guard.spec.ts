import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard';

function context(): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const guard = new JwtAuthGuard(reflector as unknown as Reflector);

  beforeEach(() => reflector.getAllAndOverride.mockReset());

  it('autorise une route publique sans JWT', () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    expect(guard.canActivate(context())).toBe(true);
  });

  it('rejette une requête authentifiée dont le token est absent', () => {
    reflector.getAllAndOverride.mockReturnValue(false);
    expect(() =>
      guard.handleRequest(undefined, undefined, { message: 'No auth token' }),
    ).toThrow(new UnauthorizedException('Authentification requise'));
  });

  it('rejette un token expiré', () => {
    expect(() =>
      guard.handleRequest(undefined, undefined, { message: 'jwt expired' }),
    ).toThrow(new UnauthorizedException('Token expiré'));
  });

  it('rejette un token invalide', () => {
    expect(() =>
      guard.handleRequest(undefined, undefined, { message: 'invalid signature' }),
    ).toThrow(new UnauthorizedException('Authentification requise'));
  });

  it('propage une UnauthorizedException du stratégie JWT', () => {
    const error = new UnauthorizedException('jeton refusé');
    expect(() => guard.handleRequest(error, undefined, undefined)).toThrow(error);
  });
});
