import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { UserRole } from '../common/enums/user-role.enum';
import { AdminBootstrapService } from './admin-bootstrap.service';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

describe('AdminBootstrapService', () => {
  const existsBy = jest.fn();
  const create = jest.fn();

  function build(env: Record<string, string | undefined>) {
    return new AdminBootstrapService(
      { existsBy } as unknown as Repository<User>,
      { create } as unknown as UsersService,
      { get: (key: string) => env[key] } as unknown as ConfigService,
    );
  }

  const env = {
    ADMIN_EMAIL: 'owner@example.com',
    ADMIN_PASSWORD: 'a'.repeat(16),
  };

  beforeEach(() => jest.resetAllMocks());

  it('creates the first admin when none exists', async () => {
    existsBy.mockResolvedValue(false);

    await build(env).onApplicationBootstrap();

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'owner@example.com',
        role: UserRole.Admin,
      }),
    );
  });

  it('does nothing once an admin exists', async () => {
    existsBy.mockResolvedValueOnce(true);

    await build(env).onApplicationBootstrap();

    expect(create).not.toHaveBeenCalled();
  });

  it('does nothing without the variables', async () => {
    await build({}).onApplicationBootstrap();

    expect(existsBy).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('refuses a short password', async () => {
    existsBy.mockResolvedValue(false);

    await build({ ...env, ADMIN_PASSWORD: 'short' }).onApplicationBootstrap();

    expect(create).not.toHaveBeenCalled();
  });
});
