import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as webpush from 'web-push';
import { UserRole } from '../common/enums/user-role.enum';
import { User } from '../users/entities/user.entity';
import { CreatePushSubscriptionDto } from './dto/create-push-subscription.dto';
import { PushSubscription } from './entities/push-subscription.entity';

/** What the admin service worker shows; `url` is opened on click. */
export interface PushPayload {
  title: string;
  body: string;
  url: string;
  /** Notifications with the same tag replace each other on the device. */
  tag?: string;
}

/** Push services answer 404/410 for subscriptions that no longer exist. */
const GONE_STATUS_CODES = new Set([404, 410]);
const ONE_DAY_SECONDS = 24 * 60 * 60;

/**
 * Web Push (VAPID) delivery to admins' browsers. Configured with
 * VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT (mailto: or https:);
 * without them the API still runs and notifications are skipped.
 */
@Injectable()
export class PushNotificationsService {
  private readonly logger = new Logger(PushNotificationsService.name);
  private readonly vapid: (webpush.VapidKeys & { subject: string }) | null;

  constructor(
    configService: ConfigService,
    @InjectRepository(PushSubscription)
    private readonly subscriptionRepository: Repository<PushSubscription>,
  ) {
    const read = (key: string) => configService.get<string>(key)?.trim() ?? '';
    const publicKey = read('VAPID_PUBLIC_KEY');
    const privateKey = read('VAPID_PRIVATE_KEY');
    const subject = read('VAPID_SUBJECT');

    if (publicKey && privateKey && subject) {
      // Validates the keys and subject; a bad value fails at boot.
      webpush.setVapidDetails(subject, publicKey, privateKey);
      this.vapid = { publicKey, privateKey, subject };
    } else {
      this.vapid = null;
      this.logger.warn(
        'Web Push is not configured (VAPID_* variables); admin notifications are disabled.',
      );
    }
  }

  getPublicKey(): string {
    if (!this.vapid) {
      throw new ServiceUnavailableException(
        'Thông báo đẩy chưa được cấu hình trên máy chủ.',
      );
    }
    return this.vapid.publicKey;
  }

  /** Saves (or moves to this admin) the browser's subscription. */
  async subscribe(
    user: User,
    dto: CreatePushSubscriptionDto,
    userAgent?: string,
  ): Promise<void> {
    this.getPublicKey();
    await this.subscriptionRepository.upsert(
      {
        endpoint: dto.endpoint,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
        userId: user.id,
        userAgent: userAgent?.slice(0, 255) ?? null,
      },
      { conflictPaths: ['endpoint'] },
    );
  }

  async unsubscribe(user: User, endpoint: string): Promise<void> {
    await this.subscriptionRepository.delete({ endpoint, userId: user.id });
  }

  /** Sends to every device of the given admin; returns how many received it. */
  async sendTest(user: User): Promise<number> {
    this.getPublicKey();
    const subscriptions = await this.subscriptionRepository.findBy({
      userId: user.id,
    });
    return this.deliver(subscriptions, {
      title: 'Dreamkit Admin',
      body: 'Thông báo đẩy đang hoạt động trên thiết bị này.',
      url: '/',
      tag: 'test',
    });
  }

  /**
   * Notifies every admin device. Never throws: a failed push must not fail
   * the order or contact request that triggered it.
   */
  async notifyAdmins(payload: PushPayload): Promise<void> {
    if (!this.vapid) {
      return;
    }
    try {
      const subscriptions = await this.subscriptionRepository.find({
        where: { user: { role: UserRole.Admin } },
        relations: { user: true },
      });
      await this.deliver(subscriptions, payload);
    } catch (error) {
      this.logger.error(`Failed to send admin notifications: ${String(error)}`);
    }
  }

  private async deliver(
    subscriptions: PushSubscription[],
    payload: PushPayload,
  ): Promise<number> {
    const body = JSON.stringify(payload);
    const results = await Promise.allSettled(
      subscriptions.map((subscription) =>
        webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          body,
          { TTL: ONE_DAY_SECONDS, urgency: 'high', timeout: 10_000 },
        ),
      ),
    );

    const gone: string[] = [];
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        return;
      }
      const statusCode = (result.reason as { statusCode?: number }).statusCode;
      if (statusCode && GONE_STATUS_CODES.has(statusCode)) {
        gone.push(subscriptions[index].id);
      } else {
        this.logger.warn(
          `Push to ${new URL(subscriptions[index].endpoint).host} failed: ${String(result.reason)}`,
        );
      }
    });

    if (gone.length) {
      await this.subscriptionRepository.delete(gone);
      this.logger.log(
        `Removed ${gone.length} expired push subscription(s) rejected by the push service`,
      );
    }
    return results.filter((result) => result.status === 'fulfilled').length;
  }
}
