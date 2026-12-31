import { User } from '../../users/schemas/user.schema';

export class TokensDto {
  accessToken: string;
  refreshToken: string;
}

export class AuthResponseDto extends TokensDto {
  user: User;
}
