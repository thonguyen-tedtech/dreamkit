import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as webpush from 'web-push';
import { User } from '../users/entities/user.entity';
import { PushSubscription } from './entities/push-subscription.entity';
import { PushNotificationsService } from './push-notifications.service';

jest.mock('web-push', () => ({
  setVapidDetails: jest.fn(),
  sendNotification: jest.fn(),
}));

const VAPID = {
  VAPID_PUBLIC_KEY: 'public-key',
  VAPID_PRIVATE_KEY: 'private-key',
  VAPID_SUBJECT: 'mailto:admin@example.com',
};

const admin = { id: 'admin-1' } as User;

const subscription = (id: string, endpoint: string) =>
  ({
    id,
    endpoint,
    p256dh: 'p',
    auth: 'a',
    userId: admin.id,
  }) as PushSubscription;

describe('PushNotificationsService', () => {
  const repository = {
    upsert: jest.fn(),
    delete: jest.fn(),
    find: jest.fn(),
    findBy: jest.fn(),
  };
  const send = webpush.sendNotification as unknown as jest.Mock<
    Promise<unknown>,
    [unknown, string, unknown]
  >;

  const create = async (config: Record<string, string>) => {
    const module = await Test.createTestingModule({
      providers: [
        PushNotificationsService,
        { provide: ConfigService, useValue: { get: (k: string) => config[k] } },
        { provide: getRepositoryToken(PushSubscription), useValue: repository },
      ],
    }).compile();
    return module.get(PushNotificationsService);
  };

  beforeEach(() => jest.clearAllMocks());

  it('configures VAPID and exposes the public key', async () => {
    const service = await create(VAPID);

    expect(webpush.setVapidDetails).toHaveBeenCalledWith(
      'mailto:admin@example.com',
      'public-key',
      'private-key',
    );
    expect(service.getPublicKey()).toBe('public-key');
  });

  it('is disabled without VAPID keys: 503 for setup, silent for notify', async () => {
    const service = await create({});

    expect(() => service.getPublicKey()).toThrow(ServiceUnavailableException);
    await service.notifyAdmins({ title: 't', body: 'b', url: '/' });
    expect(repository.find).not.toHaveBeenCalled();
  });

  it('upserts subscriptions by endpoint for the admin', async () => {
    const service = await create(VAPID);

    await service.subscribe(
      admin,
      { endpoint: 'https://push.example/1', keys: { p256dh: 'p', auth: 'a' } },
      'Chrome',
    );

    expect(repository.upsert).toHaveBeenCalledWith(
      {
        endpoint: 'https://push.example/1',
        p256dh: 'p',
        auth: 'a',
        userId: 'admin-1',
        userAgent: 'Chrome',
      },
      { conflictPaths: ['endpoint'] },
    );
  });

  it('sends the payload to every admin device and prunes expired ones', async () => {
    const service = await create(VAPID);
    repository.find.mockResolvedValue([
      subscription('s1', 'https://push.example/ok'),
      subscription('s2', 'https://push.example/gone'),
      subscription('s3', 'https://push.example/flaky'),
    ]);
    send
      .mockResolvedValueOnce({ statusCode: 201 })
      .mockRejectedValueOnce({ statusCode: 410 })
      .mockRejectedValueOnce({ statusCode: 500 });

    await service.notifyAdmins({
      title: 'Đơn mới',
      body: 'b',
      url: '/orders/',
    });

    expect(send).toHaveBeenCalledTimes(3);
    expect(JSON.parse(send.mock.calls[0][1])).toEqual({
      title: 'Đơn mới',
      body: 'b',
      url: '/orders/',
    });
    expect(repository.delete).toHaveBeenCalledWith(['s2']);
  });

  it('never throws from notifyAdmins', async () => {
    const service = await create(VAPID);
    repository.find.mockRejectedValue(new Error('db down'));

    await expect(
      service.notifyAdmins({ title: 't', body: 'b', url: '/' }),
    ).resolves.toBeUndefined();
  });

  it('sendTest reports how many devices received it', async () => {
    const service = await create(VAPID);
    repository.findBy.mockResolvedValue([
      subscription('s1', 'https://push.example/1'),
    ]);
    send.mockResolvedValue({ statusCode: 201 });

    await expect(service.sendTest(admin)).resolves.toBe(1);
  });
});
