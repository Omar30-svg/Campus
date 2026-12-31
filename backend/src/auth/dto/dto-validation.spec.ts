import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { Role } from '../../common/enums/role.enum';
import { Specialty } from '../../common/enums/specialty.enum';
import { UpdateRoleDto } from '../../users/dto/update-role.dto';
import { LoginDto } from './login.dto';
import { RegisterDto } from './register.dto';

describe('DTO validation', () => {
  it('valide RegisterDto', async () => {
    const valid = plainToInstance(RegisterDto, {
      email: '',
      password: '',
      firstName: '',
      lastName: '',
    });
    expect(await validate(valid)).toHaveLength(0);

    const invalid = plainToInstance(RegisterDto, {
      email: 'bad',
      password: '12345678',
      firstName: '',
      lastName: '',
    });
    expect(await validate(invalid)).not.toHaveLength(0);
  });

  it('valide LoginDto', async () => {
    expect(await validate(plainToInstance(LoginDto, { email: 'bad', password: '' }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(LoginDto, { email: 'admin@campus.tn', password: 'x' }))).toHaveLength(0);
  });

  it('valide UpdateRoleDto', async () => {
    expect(await validate(plainToInstance(UpdateRoleDto, { role: Role.TECHNICIAN, specialty: Specialty.IT }))).toHaveLength(0);
    expect(await validate(plainToInstance(UpdateRoleDto, { role: 'UNKNOWN', specialty: 'UNKNOWN' }))).not.toHaveLength(0);
  });

  it('transforme et valide PaginationQueryDto', async () => {
    const dto = plainToInstance(PaginationQueryDto, { page: '2', limit: '20', order: 'ASC' });
    expect(dto.page).toBe(2);
    expect(dto.limit).toBe(20);
    expect(await validate(dto)).toHaveLength(0);

    expect(await validate(plainToInstance(PaginationQueryDto, { page: 0, limit: 101 }))).not.toHaveLength(0);
  });

  it('rejette un identifiant MongoDB invalide', () => {
    expect(() => new ParseObjectIdPipe().transform('bad')).toThrow(BadRequestException);
  });

  it('applique whitelist et forbidNonWhitelisted', async () => {
    const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
    await expect(
      pipe.transform({ email: 'admin@campus.tn', password: 'Admin1', unknown: true }, {
        type: 'body',
        metatype: LoginDto,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
