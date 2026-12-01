import { randomUUID } from 'node:crypto';
import type {
  EdirEventView,
  EdirSupportRequestAdminView,
  HouseholdView,
} from '@equb-edir/shared';
import { prisma } from '../db/prisma.js';
import type { IAuthRepository } from './auth.repository.js';
import type { InMemoryMemberRepository } from './member.repository.js';

export interface IEdirAdminRepository {
  createHousehold(input: {
    organizationId: string;
    headUserId: string;
    householdName: string;
    memberCount: number;
    emergencyContactName: string | null;
    emergencyContactPhone: string | null;
  }): Promise<HouseholdView>;
  listHouseholds(organizationId: string): Promise<HouseholdView[]>;
  createEvent(input: {
    organizationId: string;
    organizationName: string;
    title: string;
    eventType: 'MEETING' | 'FUNERAL' | 'EMERGENCY' | 'ANNOUNCEMENT';
    description: string;
    eventDate: Date;
    location: string | null;
    allowRsvp: boolean;
    isMemberVisible: boolean;
  }): Promise<EdirEventView>;
  listSupportRequests(organizationId: string): Promise<EdirSupportRequestAdminView[]>;
  findSupportRequestById(id: string): Promise<{
    id: string;
    organizationId: string;
    userId: string;
    status: string;
    distributedAt: Date | null;
    distributedAmount: number | null;
  } | null>;
  updateSupportRequestReview(input: {
    id: string;
    status: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'CLOSED';
    reviewNote: string | null;
  }): Promise<EdirSupportRequestAdminView>;
  markAssistanceDistributed(input: {
    id: string;
    amount: number;
  }): Promise<EdirSupportRequestAdminView>;
}

export class PrismaEdirAdminRepository implements IEdirAdminRepository {
  async createHousehold(input: {
    organizationId: string;
    headUserId: string;
    householdName: string;
    memberCount: number;
    emergencyContactName: string | null;
    emergencyContactPhone: string | null;
  }): Promise<HouseholdView> {
    const h = await prisma.household.create({
      data: input,
      include: { headUser: { select: { fullName: true } } },
    });
    return {
      id: h.id,
      organizationId: h.organizationId,
      headUserId: h.headUserId,
      headName: h.headUser.fullName,
      householdName: h.householdName,
      memberCount: h.memberCount,
      emergencyContactName: h.emergencyContactName,
      emergencyContactPhone: h.emergencyContactPhone,
      createdAt: h.createdAt.toISOString(),
    };
  }

  async listHouseholds(organizationId: string): Promise<HouseholdView[]> {
    const rows = await prisma.household.findMany({
      where: { organizationId },
      include: { headUser: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((h) => ({
      id: h.id,
      organizationId: h.organizationId,
      headUserId: h.headUserId,
      headName: h.headUser.fullName,
      householdName: h.householdName,
      memberCount: h.memberCount,
      emergencyContactName: h.emergencyContactName,
      emergencyContactPhone: h.emergencyContactPhone,
      createdAt: h.createdAt.toISOString(),
    }));
  }

  async createEvent(input: {
    organizationId: string;
    organizationName: string;
    title: string;
    eventType: 'MEETING' | 'FUNERAL' | 'EMERGENCY' | 'ANNOUNCEMENT';
    description: string;
    eventDate: Date;
    location: string | null;
    allowRsvp: boolean;
    isMemberVisible: boolean;
  }): Promise<EdirEventView> {
    const ev = await prisma.edirEvent.create({
      data: {
        organizationId: input.organizationId,
        title: input.title,
        eventType: input.eventType,
        description: input.description,
        eventDate: input.eventDate,
        location: input.location,
        allowRsvp: input.allowRsvp,
        isMemberVisible: input.isMemberVisible,
      },
    });
    return {
      id: ev.id,
      organizationId: ev.organizationId,
      organizationName: input.organizationName,
      title: ev.title,
      eventType: ev.eventType,
      description: ev.description,
      eventDate: ev.eventDate.toISOString(),
      location: ev.location,
      allowRsvp: ev.allowRsvp,
      myRsvpStatus: null,
    };
  }

  async listSupportRequests(organizationId: string): Promise<EdirSupportRequestAdminView[]> {
    const rows = await prisma.supportRequest.findMany({
      where: { organizationId },
      include: { user: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      category: r.category,
      description: r.description,
      status: r.status,
      requesterName: r.user.fullName,
      reviewNote: r.reviewNote,
      distributedAmount: r.distributedAmount,
      distributedAt: r.distributedAt ? r.distributedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  async findSupportRequestById(id: string) {
    return prisma.supportRequest.findUnique({
      where: { id },
      select: {
        id: true,
        organizationId: true,
        userId: true,
        status: true,
        distributedAt: true,
        distributedAmount: true,
      },
    });
  }

  async updateSupportRequestReview(input: {
    id: string;
    status: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'CLOSED';
    reviewNote: string | null;
  }): Promise<EdirSupportRequestAdminView> {
    const r = await prisma.supportRequest.update({
      where: { id: input.id },
      data: { status: input.status, reviewNote: input.reviewNote },
      include: { user: { select: { fullName: true } } },
    });
    return {
      id: r.id,
      organizationId: r.organizationId,
      category: r.category,
      description: r.description,
      status: r.status,
      requesterName: r.user.fullName,
      reviewNote: r.reviewNote,
      distributedAmount: r.distributedAmount,
      distributedAt: r.distributedAt ? r.distributedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }

  async markAssistanceDistributed(input: {
    id: string;
    amount: number;
  }): Promise<EdirSupportRequestAdminView> {
    const r = await prisma.supportRequest.update({
      where: { id: input.id },
      data: {
        status: 'CLOSED',
        distributedAmount: input.amount,
        distributedAt: new Date(),
      },
      include: { user: { select: { fullName: true } } },
    });
    return {
      id: r.id,
      organizationId: r.organizationId,
      category: r.category,
      description: r.description,
      status: r.status,
      requesterName: r.user.fullName,
      reviewNote: r.reviewNote,
      distributedAmount: r.distributedAmount,
      distributedAt: r.distributedAt ? r.distributedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}

export class InMemoryEdirAdminRepository implements IEdirAdminRepository {
  public households = new Map<string, HouseholdView>();
  public distributions = new Map<
    string,
    { reviewNote: string | null; distributedAmount: number | null; distributedAt: Date | null }
  >();

  constructor(
    private readonly memberRepo: InMemoryMemberRepository,
    private readonly authRepo: IAuthRepository,
  ) {}

  async createHousehold(input: {
    organizationId: string;
    headUserId: string;
    householdName: string;
    memberCount: number;
    emergencyContactName: string | null;
    emergencyContactPhone: string | null;
  }): Promise<HouseholdView> {
    const head = await this.authRepo.findUserById(input.headUserId);
    const h: HouseholdView = {
      id: randomUUID(),
      organizationId: input.organizationId,
      headUserId: input.headUserId,
      headName: head?.fullName ?? 'Member',
      householdName: input.householdName,
      memberCount: input.memberCount,
      emergencyContactName: input.emergencyContactName,
      emergencyContactPhone: input.emergencyContactPhone,
      createdAt: new Date().toISOString(),
    };
    this.households.set(h.id, h);
    return h;
  }

  async listHouseholds(organizationId: string): Promise<HouseholdView[]> {
    return Array.from(this.households.values()).filter((h) => h.organizationId === organizationId);
  }

  async createEvent(input: {
    organizationId: string;
    organizationName: string;
    title: string;
    eventType: 'MEETING' | 'FUNERAL' | 'EMERGENCY' | 'ANNOUNCEMENT';
    description: string;
    eventDate: Date;
    location: string | null;
    allowRsvp: boolean;
    isMemberVisible: boolean;
  }): Promise<EdirEventView> {
    const id = randomUUID();
    this.memberRepo.events.set(id, { id, ...input });
    return {
      id,
      organizationId: input.organizationId,
      organizationName: input.organizationName,
      title: input.title,
      eventType: input.eventType,
      description: input.description,
      eventDate: input.eventDate.toISOString(),
      location: input.location,
      allowRsvp: input.allowRsvp,
      myRsvpStatus: null,
    };
  }

  async listSupportRequests(organizationId: string): Promise<EdirSupportRequestAdminView[]> {
    const rows = Array.from(this.memberRepo.supportRequests.values()).filter(
      (r) => r.organizationId === organizationId,
    );
    return Promise.all(
      rows.map(async (r) => {
        const user = await this.authRepo.findUserById(r.userId);
        const dist = this.distributions.get(r.id);
        return {
          id: r.id,
          organizationId: r.organizationId,
          category: r.category,
          description: r.description,
          status: r.status,
          requesterName: user?.fullName ?? 'Member',
          reviewNote: dist?.reviewNote ?? null,
          distributedAmount: dist?.distributedAmount ?? null,
          distributedAt: dist?.distributedAt ? dist.distributedAt.toISOString() : null,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        };
      }),
    );
  }

  async findSupportRequestById(id: string) {
    const r = this.memberRepo.supportRequests.get(id);
    if (!r) return null;
    const dist = this.distributions.get(id);
    return {
      id: r.id,
      organizationId: r.organizationId,
      userId: r.userId,
      status: r.status,
      distributedAt: dist?.distributedAt ?? null,
      distributedAmount: dist?.distributedAmount ?? null,
    };
  }

  async updateSupportRequestReview(input: {
    id: string;
    status: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'CLOSED';
    reviewNote: string | null;
  }): Promise<EdirSupportRequestAdminView> {
    const r = this.memberRepo.supportRequests.get(input.id);
    if (!r) throw new Error('Support request not found');
    this.memberRepo.supportRequests.set(r.id, { ...r, status: input.status, updatedAt: new Date() });
    const prevDist = this.distributions.get(r.id);
    this.distributions.set(r.id, {
      reviewNote: input.reviewNote,
      distributedAmount: prevDist?.distributedAmount ?? null,
      distributedAt: prevDist?.distributedAt ?? null,
    });
    const list = await this.listSupportRequests(r.organizationId);
    return list.find((item) => item.id === r.id)!;
  }

  async markAssistanceDistributed(input: {
    id: string;
    amount: number;
  }): Promise<EdirSupportRequestAdminView> {
    const r = this.memberRepo.supportRequests.get(input.id);
    if (!r) throw new Error('Support request not found');
    this.memberRepo.supportRequests.set(r.id, { ...r, status: 'CLOSED', updatedAt: new Date() });
    const prevDist = this.distributions.get(r.id);
    this.distributions.set(r.id, {
      reviewNote: prevDist?.reviewNote ?? null,
      distributedAmount: input.amount,
      distributedAt: new Date(),
    });
    const list = await this.listSupportRequests(r.organizationId);
    return list.find((item) => item.id === r.id)!;
  }
}
