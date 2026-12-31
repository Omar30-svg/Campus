import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomUUID, timingSafeEqual } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { User } from '../users/schemas/user.schema';
import { UsersService } from '../users/users.service';
import { AuthResponseDto, TokensDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtPayload } from './jwt-payload.interface';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** Inscription publique : le rôle est toujours USER (jamais fourni par le client). */
  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const user = await this.users.create({
      email: dto.email,
      password: dto.password,
      firstName: dto.firstName,
      lastName: dto.lastName,
    });
    const tokens = await this.issueTokens(user);
    return { ...tokens, user };
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const found = await this.users.findByEmailWithSecrets(dto.email);
    // Même message pour e-mail inconnu et mot de passe faux : pas de fuite d'information.
    const valid = found ? await bcrypt.compare(dto.password, found.passwordHash) : false;
    if (!found || !valid) throw new UnauthorizedException('E-mail ou mot de passe incorrect');
    if (!found.isActive) throw new UnauthorizedException('Ce compte est désactivé');

    const user = await this.users.findById(found.id);
    const tokens = await this.issueTokens(user);
    return { ...tokens, user };
  }

  /** Rotation : l'ancien refresh token devient invalide dès qu'un nouveau est émis. */
  async refresh(refreshToken: string): Promise<TokensDto> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Refresh token invalide ou expiré');
    }

    const user = await this.users.findByIdWithRefreshHash(payload.sub);
    if (!user || !user.isActive || !user.refreshTokenHash) {
      throw new UnauthorizedException('Session expirée, veuillez vous reconnecter');
    }
    if (!this.hashMatches(refreshToken, user.refreshTokenHash)) {
      await this.users.setRefreshTokenHash(user.id, null); // réutilisation suspecte : on coupe la session
      throw new UnauthorizedException('Session expirée, veuillez vous reconnecter');
    }
    return this.issueTokens(user);
  }

  async logout(userId: string): Promise<void> {
    await this.users.setRefreshTokenHash(userId, null);
  }

  private async issueTokens(user: Pick<User, 'id' | 'email'>): Promise<TokensDto> {
    const payload: JwtPayload = { sub: user.id, email: user.email };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
        expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '15m') as never,
      }),
      this.jwt.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get<string>('JWT_REFRESH_EXPIRES_IN', '7d') as never,
        jwtid: randomUUID(), // identifiant unique : deux refresh émis dans la même seconde restent différents
      }),
    ]);
    await this.users.setRefreshTokenHash(user.id, this.hashToken(refreshToken));
    return { accessToken, refreshToken };
  }

  /**
   * SHA-256 et non bcrypt : bcrypt ne lit que les 72 premiers octets, or tous les JWT d'un même
   * utilisateur commencent par les mêmes 72 octets (en-tête + sub + e-mail). Le token étant
   * déjà à haute entropie, un hash rapide suffit.
   */
  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private hashMatches(token: string, storedHash: string): boolean {
    const a = Buffer.from(this.hashToken(token));
    const b = Buffer.from(storedHash);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
