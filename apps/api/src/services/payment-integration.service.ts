import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  ERROR_CODES,
  MembershipStatus,
  type CreatePaymentIntentInput,
  type NotificationPreferencesView,
  type PaymentIntentView,
  type PaymentWebhookInput,
  type UpdateNotificationPreferencesInput,
} from '@equb-edir/shared';
import {
  type IMemberRepository,
  PrismaMemberRepository,
} from '../repositories/member.repository.js';
import {
  type IOrganizationRepository,
  PrismaOrganizationRepository,
} from '../repositories/organization.repository.js';
import {
  type IPlatformRepository,
  PrismaPlatformRepository,
} from '../repositories/platform.repository.js';
import { AppError } from '../utils/errors.js';

const WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET ?? 'dev-webhook-hmac-secret-32-chars';

export function signWebhookPayload(payload: string): string {
  return createHmac('sha256', WEBHOOK_SECRET).update(payload).digest('hex');
}

export class PaymentIntegrationService {
  constructor(
    private readonly platformRepo: IPlatformRepository = new PrismaPlatformRepository(),
    private readonly orgRepo: IOrganizationRepository = new PrismaOrganizationRepository(),
    private readonly memberRepo: IMemberRepository = new PrismaMemberRepository(),
  ) {}

  async createIntent(userId: string, input: CreatePaymentIntentInput): Promise<PaymentIntentView> {
    const membership = await this.orgRepo.findMembership(userId, input.organizationId);
    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw AppError.forbidden('Active organization membership is required');
    }

    const org = await this.orgRepo.findById(input.organizationId);
    if (!org) throw AppError.notFound('Organization not found');

    const providerReference = `${input.provider}-${randomBytes(6).toString('hex').toUpperCase()}`;
    return this.platformRepo.createPaymentIntent({
      organizationId: org.id,
      userId,
      provider: input.provider,
      amount: input.amount,
      currency: (org.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      providerReference,
      checkoutUrl: `https://pay.sandbox.digital-edir-equb.local/${input.provider.toLowerCase()}/${providerReference}`,
    });
  }

  async listMyIntents(userId: string): Promise<PaymentIntentView[]> {
    return this.platformRepo.listUserPaymentIntents(userId);
  }

  async handleWebhook(
    rawPayload: string,
    signatureHeader: string | undefined,
    input: PaymentWebhookInput,
  ): Promise<PaymentIntentView> {
    if (!signatureHeader) {
      throw AppError.unauthorized('Missing webhook signature header');
    }

    const expected = signWebhookPayload(rawPayload);
    const sigBuf = Buffer.from(signatureHeader);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      throw AppError.unauthorized('Invalid webhook HMAC signature');
    }

    const intent = await this.platformRepo.findPaymentIntentByReference(input.providerReference);
    if (!intent) {
      throw AppError.notFound('Payment intent not found');
    }

    // Replay / idempotency protection
    if (intent.lastEventId === input.eventId || intent.status === 'CONFIRMED') {
      throw new AppError(ERROR_CODES.CONFLICT, 'Duplicate webhook event ignored (replay protection)');
    }

    const updated = await this.platformRepo.updatePaymentIntentStatus({
      id: intent.id,
      status: input.status,
      eventId: input.eventId,
    });

    await this.memberRepo.createNotification({
      userId: intent.userId,
      organizationId: intent.organizationId,
      category: 'PAYMENT',
      title: input.status === 'CONFIRMED' ? 'Online Payment Confirmed' : 'Online Payment Failed',
      message: `Provider payment ${intent.providerReference} (${intent.amount} ${intent.currency}) status: ${input.status}.`,
    });

    return updated;
  }

  async getNotificationPreferences(userId: string): Promise<NotificationPreferencesView> {
    return this.platformRepo.getNotificationPreferences(userId);
  }

  async updateNotificationPreferences(
    userId: string,
    input: UpdateNotificationPreferencesInput,
  ): Promise<NotificationPreferencesView> {
    return this.platformRepo.upsertNotificationPreferences(userId, input);
  }
}
