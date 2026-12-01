import type {
  AdminUpdateUserStatusInput,
  AnnouncementView,
  ApiResponse,
  AuditLogView,
  AuthResult,
  AuthSessionInfo,
  AuthTokens,
  AuthUser,
  ChangePasswordInput,
  CompleteEqubPayoutInput,
  ConductLotteryInput,
  ContributionObligationView,
  CreateAnnouncementInput,
  CreateEdirEventInput,
  CreateEqubCycleInput,
  CreateHouseholdInput,
  CreateInvitationInput,
  CreateLedgerEntryInput,
  CreateMeetingInput,
  CreateOrganizationInput,
  CreatePaymentIntentInput,
  CreatePlatformTicketInput,
  CreateSupportRequestInput,
  DistributeAssistanceInput,
  EdirAdminOverview,
  EdirEventView,
  EdirSupportRequestAdminView,
  EqubAdminOverview,
  EqubCycleView,
  EqubLotteryDrawView,
  EqubPaymentVerificationItem,
  EqubPayoutView,
  FinanceReconciliationSummary,
  ForgotPasswordInput,
  HouseholdView,
  JoinRequestView,
  LedgerEntryView,
  LoginInput,
  MeetingRecordView,
  MemberDashboardSummary,
  MemberNotificationView,
  NotificationPreferencesView,
  OrganizationDetail,
  OrganizationInvitationView,
  OrganizationMemberView,
  OrganizationReportSummary,
  OrganizationSummary,
  OrganizationVerificationView,
  PaginationMeta,
  PaymentIntentView,
  PaymentReceiptView,
  PaymentTransactionView,
  PlatformSupportTicketView,
  RegisterInput,
  ResetPasswordInput,
  ReverseLedgerEntryInput,
  ReviewJoinRequestInput,
  ReviewOrgVerificationInput,
  ReviewSupportRequestInput,
  SubmitPaymentEvidenceInput,
  SuperAdminOverview,
  SupportRequestView,
  SystemHealthStatus,
  SystemModuleDescriptor,
  UpdateMembershipRoleInput,
  UpdateOrganizationInput,
  UpdatePlatformTicketInput,
  UpdateProfileInput,
  VerifyPaymentInput,
} from '@equb-edir/shared';
import { webEnv } from './env';

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(code: string, message: string, statusCode: number) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface RequestOptions extends Omit<RequestInit, 'signal'> {
  timeoutMs?: number;
  accessToken?: string | null;
}

export async function apiRequestWithMeta<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; meta?: PaginationMeta }> {
  const { timeoutMs = 8000, headers, accessToken, ...rest } = options;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${webEnv.apiUrl}${normalizedPath}`;

  try {
    const response = await fetch(url, {
      ...rest,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...headers,
      },
    });

    const payload = (await response.json()) as ApiResponse<T>;
    if (!response.ok || !payload.success) {
      const errorCode = !payload.success ? payload.error.code : 'HTTP_ERROR';
      const errorMessage = !payload.success ? payload.error.message : response.statusText;
      throw new ApiClientError(errorCode, errorMessage, response.status);
    }

    return { data: payload.data, meta: payload.meta };
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiClientError('TIMEOUT', 'Request timed out on slow connection', 408);
    }
    throw new ApiClientError('NETWORK_ERROR', 'Unable to reach the API server', 0);
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const result = await apiRequestWithMeta<T>(path, options);
  return result.data;
}

export async function fetchSystemHealth(): Promise<SystemHealthStatus> {
  return apiRequest<SystemHealthStatus>('/health');
}

export async function fetchSystemModules(): Promise<SystemModuleDescriptor[]> {
  return apiRequest<SystemModuleDescriptor[]>('/system/modules');
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  return apiRequest<AuthResult>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  return apiRequest<AuthResult>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function refreshAuthTokens(refreshToken: string): Promise<{ tokens: AuthTokens }> {
  return apiRequest<{ tokens: AuthTokens }>('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
}

export async function logoutUser(refreshToken: string): Promise<void> {
  await apiRequest<{ loggedOut: boolean }>('/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
}

export async function forgotPassword(
  input: ForgotPasswordInput,
): Promise<{ message: string; devResetToken?: string }> {
  return apiRequest<{ message: string; devResetToken?: string }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  await apiRequest<{ reset: boolean }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchCurrentUser(accessToken: string): Promise<AuthUser> {
  return apiRequest<AuthUser>('/auth/me', { accessToken });
}

export async function updateMyProfile(
  accessToken: string,
  input: UpdateProfileInput,
): Promise<AuthUser> {
  return apiRequest<AuthUser>('/users/me', {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function changeMyPassword(
  accessToken: string,
  input: ChangePasswordInput,
): Promise<void> {
  await apiRequest<{ changed: boolean }>('/users/me/change-password', {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchMySessions(accessToken: string): Promise<AuthSessionInfo[]> {
  return apiRequest<AuthSessionInfo[]>('/users/me/sessions', { accessToken });
}

export async function revokeMySession(accessToken: string, sessionId: string): Promise<void> {
  await apiRequest<{ revoked: boolean }>(`/users/me/sessions/${sessionId}`, {
    method: 'DELETE',
    accessToken,
  });
}

export async function adminListUsers(
  accessToken: string,
  params?: { search?: string; page?: number; limit?: number },
): Promise<{ data: AuthUser[]; meta?: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequestWithMeta<AuthUser[]>(`/users${suffix}`, { accessToken });
}

export async function adminUpdateUserStatus(
  accessToken: string,
  userId: string,
  input: AdminUpdateUserStatusInput,
): Promise<AuthUser> {
  return apiRequest<AuthUser>(`/users/${userId}/status`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function discoverOrganizations(params?: {
  search?: string;
  type?: string;
  page?: number;
}): Promise<{ data: OrganizationSummary[]; meta?: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.type) qs.set('type', params.type);
  if (params?.page) qs.set('page', String(params.page));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequestWithMeta<OrganizationSummary[]>(`/organizations/discover${suffix}`);
}

export async function fetchMyOrganizations(
  accessToken: string,
  params?: { search?: string; type?: string; status?: string },
): Promise<{ data: OrganizationSummary[]; meta?: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.type) qs.set('type', params.type);
  if (params?.status) qs.set('status', params.status);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequestWithMeta<OrganizationSummary[]>(`/organizations/mine${suffix}`, {
    accessToken,
  });
}

export async function createOrganization(
  accessToken: string,
  input: CreateOrganizationInput,
): Promise<OrganizationDetail> {
  return apiRequest<OrganizationDetail>('/organizations', {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchOrganizationDetail(
  orgId: string,
  accessToken?: string | null,
): Promise<OrganizationDetail> {
  return apiRequest<OrganizationDetail>(`/organizations/${orgId}`, { accessToken });
}

export async function updateOrganization(
  accessToken: string,
  orgId: string,
  input: UpdateOrganizationInput,
): Promise<OrganizationDetail> {
  return apiRequest<OrganizationDetail>(`/organizations/${orgId}`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchOrganizationMembers(
  accessToken: string,
  orgId: string,
): Promise<OrganizationMemberView[]> {
  return apiRequest<OrganizationMemberView[]>(`/organizations/${orgId}/members`, { accessToken });
}

export async function updateOrganizationMember(
  accessToken: string,
  orgId: string,
  membershipId: string,
  input: UpdateMembershipRoleInput,
): Promise<OrganizationMemberView[]> {
  return apiRequest<OrganizationMemberView[]>(
    `/organizations/${orgId}/members/${membershipId}`,
    {
      method: 'PATCH',
      accessToken,
      body: JSON.stringify(input),
    },
  );
}

export async function createOrganizationInvitation(
  accessToken: string,
  orgId: string,
  input: CreateInvitationInput,
): Promise<OrganizationInvitationView> {
  return apiRequest<OrganizationInvitationView>(`/organizations/${orgId}/invitations`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchOrganizationInvitations(
  accessToken: string,
  orgId: string,
): Promise<OrganizationInvitationView[]> {
  return apiRequest<OrganizationInvitationView[]>(`/organizations/${orgId}/invitations`, {
    accessToken,
  });
}

export async function joinByInvitationCode(
  accessToken: string,
  code: string,
): Promise<OrganizationDetail> {
  return apiRequest<OrganizationDetail>('/organizations/join-by-code', {
    method: 'POST',
    accessToken,
    body: JSON.stringify({ code }),
  });
}

export async function requestToJoinOrganization(
  accessToken: string,
  orgId: string,
  message?: string,
): Promise<JoinRequestView> {
  return apiRequest<JoinRequestView>(`/organizations/${orgId}/join-requests`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify({ message }),
  });
}

export async function fetchJoinRequests(
  accessToken: string,
  orgId: string,
): Promise<JoinRequestView[]> {
  return apiRequest<JoinRequestView[]>(`/organizations/${orgId}/join-requests`, { accessToken });
}

export async function reviewJoinRequest(
  accessToken: string,
  orgId: string,
  requestId: string,
  input: ReviewJoinRequestInput,
): Promise<JoinRequestView[]> {
  return apiRequest<JoinRequestView[]>(`/organizations/${orgId}/join-requests/${requestId}`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function leaveOrganization(accessToken: string, orgId: string): Promise<void> {
  await apiRequest<{ left: boolean }>(`/organizations/${orgId}/leave`, {
    method: 'POST',
    accessToken,
  });
}

export async function fetchMemberDashboard(accessToken: string): Promise<MemberDashboardSummary> {
  return apiRequest<MemberDashboardSummary>('/member/dashboard', { accessToken });
}

export async function submitPaymentEvidence(
  accessToken: string,
  input: SubmitPaymentEvidenceInput,
): Promise<PaymentTransactionView> {
  return apiRequest<PaymentTransactionView>('/member/payments', {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchMyPayments(
  accessToken: string,
  params?: { organizationId?: string; status?: string },
): Promise<{ data: PaymentTransactionView[]; meta?: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.organizationId) qs.set('organizationId', params.organizationId);
  if (params?.status) qs.set('status', params.status);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequestWithMeta<PaymentTransactionView[]>(`/member/payments${suffix}`, {
    accessToken,
  });
}

export async function fetchPaymentReceipt(
  accessToken: string,
  paymentId: string,
): Promise<PaymentReceiptView> {
  return apiRequest<PaymentReceiptView>(`/member/payments/${paymentId}/receipt`, { accessToken });
}

export async function fetchEqubMemberArea(
  accessToken: string,
  orgId: string,
): Promise<{
  organization: OrganizationDetail;
  obligations: ContributionObligationView[];
  publishedPayouts: EqubPayoutView[];
}> {
  return apiRequest(`/member/equb/${orgId}`, { accessToken });
}

export async function acknowledgePayout(
  accessToken: string,
  payoutId: string,
): Promise<EqubPayoutView> {
  return apiRequest<EqubPayoutView>(`/member/payouts/${payoutId}/acknowledge`, {
    method: 'POST',
    accessToken,
  });
}

export async function fetchEdirMemberArea(
  accessToken: string,
  orgId: string,
): Promise<{
  organization: OrganizationDetail;
  obligations: ContributionObligationView[];
  events: EdirEventView[];
  mySupportRequests: SupportRequestView[];
}> {
  return apiRequest(`/member/edir/${orgId}`, { accessToken });
}

export async function rsvpToEvent(
  accessToken: string,
  eventId: string,
  status: 'GOING' | 'VOLUNTEER' | 'NOT_GOING',
): Promise<void> {
  await apiRequest<{ updated: boolean }>(`/member/edir/events/${eventId}/rsvp`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify({ status }),
  });
}

export async function submitSupportRequest(
  accessToken: string,
  orgId: string,
  input: CreateSupportRequestInput,
): Promise<SupportRequestView> {
  return apiRequest<SupportRequestView>(`/member/edir/${orgId}/support-requests`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchNotifications(
  accessToken: string,
  params?: { category?: string; unreadOnly?: boolean },
): Promise<{ items: MemberNotificationView[]; unreadCount: number }> {
  const qs = new URLSearchParams();
  if (params?.category) qs.set('category', params.category);
  if (params?.unreadOnly) qs.set('unreadOnly', 'true');
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{ items: MemberNotificationView[]; unreadCount: number }>(
    `/member/notifications${suffix}`,
    { accessToken },
  );
}

export async function markNotificationRead(
  accessToken: string,
  notificationId: string,
): Promise<void> {
  await apiRequest<{ read: boolean }>(`/member/notifications/${notificationId}/read`, {
    method: 'PATCH',
    accessToken,
  });
}

export async function markAllNotificationsRead(accessToken: string): Promise<void> {
  await apiRequest<{ readAll: boolean }>('/member/notifications/read-all', {
    method: 'POST',
    accessToken,
  });
}

export async function fetchEqubAdminOverview(
  accessToken: string,
  orgId: string,
): Promise<EqubAdminOverview> {
  return apiRequest<EqubAdminOverview>(`/equb/${orgId}/overview`, { accessToken });
}

export async function fetchEqubCycles(
  accessToken: string,
  orgId: string,
): Promise<EqubCycleView[]> {
  return apiRequest<EqubCycleView[]>(`/equb/${orgId}/cycles`, { accessToken });
}

export async function createEqubCycle(
  accessToken: string,
  orgId: string,
  input: CreateEqubCycleInput,
): Promise<EqubCycleView> {
  return apiRequest<EqubCycleView>(`/equb/${orgId}/cycles`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchEqubVerifications(
  accessToken: string,
  orgId: string,
): Promise<EqubPaymentVerificationItem[]> {
  return apiRequest<EqubPaymentVerificationItem[]>(`/equb/${orgId}/verifications`, { accessToken });
}

export async function verifyEqubPayment(
  accessToken: string,
  orgId: string,
  paymentId: string,
  input: VerifyPaymentInput,
): Promise<void> {
  await apiRequest<{ verified: boolean }>(`/equb/${orgId}/verifications/${paymentId}`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchEqubLotteryDraws(
  accessToken: string,
  orgId: string,
): Promise<EqubLotteryDrawView[]> {
  return apiRequest<EqubLotteryDrawView[]>(`/equb/${orgId}/lottery`, { accessToken });
}

export async function conductEqubLotteryDraw(
  accessToken: string,
  orgId: string,
  input: ConductLotteryInput,
): Promise<{ draw: EqubLotteryDrawView; payout: EqubPayoutView }> {
  return apiRequest(`/equb/${orgId}/lottery/draw`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchEqubPayouts(
  accessToken: string,
  orgId: string,
): Promise<EqubPayoutView[]> {
  return apiRequest<EqubPayoutView[]>(`/equb/${orgId}/payouts`, { accessToken });
}

export async function completeEqubPayout(
  accessToken: string,
  orgId: string,
  payoutId: string,
  input: CompleteEqubPayoutInput,
): Promise<EqubPayoutView> {
  return apiRequest<EqubPayoutView>(`/equb/${orgId}/payouts/${payoutId}/complete`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

// Module 6: Edir Admin
export async function fetchEdirAdminOverview(
  accessToken: string,
  orgId: string,
): Promise<EdirAdminOverview> {
  return apiRequest<EdirAdminOverview>(`/edir/${orgId}/overview`, { accessToken });
}

export async function fetchEdirHouseholds(
  accessToken: string,
  orgId: string,
): Promise<HouseholdView[]> {
  return apiRequest<HouseholdView[]>(`/edir/${orgId}/households`, { accessToken });
}

export async function createEdirHousehold(
  accessToken: string,
  orgId: string,
  input: CreateHouseholdInput,
): Promise<HouseholdView> {
  return apiRequest<HouseholdView>(`/edir/${orgId}/households`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function createEdirEvent(
  accessToken: string,
  orgId: string,
  input: CreateEdirEventInput,
): Promise<EdirEventView> {
  return apiRequest<EdirEventView>(`/edir/${orgId}/events`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchEdirSupportRequests(
  accessToken: string,
  orgId: string,
): Promise<EdirSupportRequestAdminView[]> {
  return apiRequest<EdirSupportRequestAdminView[]>(`/edir/${orgId}/support-requests`, {
    accessToken,
  });
}

export async function reviewEdirSupportRequest(
  accessToken: string,
  orgId: string,
  requestId: string,
  input: ReviewSupportRequestInput,
): Promise<EdirSupportRequestAdminView> {
  return apiRequest<EdirSupportRequestAdminView>(`/edir/${orgId}/support-requests/${requestId}`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function distributeEdirAssistance(
  accessToken: string,
  orgId: string,
  requestId: string,
  input: DistributeAssistanceInput,
): Promise<EdirSupportRequestAdminView> {
  return apiRequest<EdirSupportRequestAdminView>(
    `/edir/${orgId}/support-requests/${requestId}/distribute`,
    {
      method: 'POST',
      accessToken,
      body: JSON.stringify(input),
    },
  );
}

// Module 7: Finance
export async function fetchFinanceLedger(
  accessToken: string,
  orgId: string,
): Promise<LedgerEntryView[]> {
  return apiRequest<LedgerEntryView[]>(`/finance/${orgId}/ledger`, { accessToken });
}

export async function createFinanceEntry(
  accessToken: string,
  orgId: string,
  input: CreateLedgerEntryInput,
): Promise<LedgerEntryView> {
  return apiRequest<LedgerEntryView>(`/finance/${orgId}/entries`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function reverseFinanceEntry(
  accessToken: string,
  orgId: string,
  entryId: string,
  input: ReverseLedgerEntryInput,
): Promise<LedgerEntryView> {
  return apiRequest<LedgerEntryView>(`/finance/${orgId}/entries/${entryId}/reverse`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchFinanceReconciliation(
  accessToken: string,
  orgId: string,
): Promise<FinanceReconciliationSummary> {
  return apiRequest<FinanceReconciliationSummary>(`/finance/${orgId}/reconciliation`, {
    accessToken,
  });
}

// Module 8: Communication
export async function fetchAnnouncements(
  accessToken: string,
  orgId: string,
): Promise<AnnouncementView[]> {
  return apiRequest<AnnouncementView[]>(`/communication/${orgId}/announcements`, { accessToken });
}

export async function publishAnnouncement(
  accessToken: string,
  orgId: string,
  input: CreateAnnouncementInput,
): Promise<AnnouncementView> {
  return apiRequest<AnnouncementView>(`/communication/${orgId}/announcements`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchMeetings(
  accessToken: string,
  orgId: string,
): Promise<MeetingRecordView[]> {
  return apiRequest<MeetingRecordView[]>(`/communication/${orgId}/meetings`, { accessToken });
}

export async function createMeeting(
  accessToken: string,
  orgId: string,
  input: CreateMeetingInput,
): Promise<MeetingRecordView> {
  return apiRequest<MeetingRecordView>(`/communication/${orgId}/meetings`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

// Module 9: Payment Intents
export async function createPaymentIntent(
  accessToken: string,
  input: CreatePaymentIntentInput,
): Promise<PaymentIntentView> {
  return apiRequest<PaymentIntentView>('/payments/intents', {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

// Module 10: Reports
export async function fetchOrganizationReportSummary(
  accessToken: string,
  orgId: string,
): Promise<OrganizationReportSummary> {
  return apiRequest<OrganizationReportSummary>(`/reports/${orgId}/summary`, { accessToken });
}

// Module 11: Super Admin
export async function fetchSuperAdminOverview(accessToken: string): Promise<SuperAdminOverview> {
  return apiRequest<SuperAdminOverview>('/admin/overview', { accessToken });
}

export async function fetchOrgVerifications(
  accessToken: string,
): Promise<OrganizationVerificationView[]> {
  return apiRequest<OrganizationVerificationView[]>('/admin/verifications', { accessToken });
}

export async function reviewOrgVerification(
  accessToken: string,
  verificationId: string,
  input: ReviewOrgVerificationInput,
): Promise<OrganizationVerificationView> {
  return apiRequest<OrganizationVerificationView>(`/admin/verifications/${verificationId}`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchPlatformTickets(
  accessToken: string,
): Promise<PlatformSupportTicketView[]> {
  return apiRequest<PlatformSupportTicketView[]>('/admin/tickets', { accessToken });
}

export async function createPlatformTicket(
  accessToken: string,
  input: CreatePlatformTicketInput,
): Promise<PlatformSupportTicketView> {
  return apiRequest<PlatformSupportTicketView>('/admin/tickets', {
    method: 'POST',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function updatePlatformTicket(
  accessToken: string,
  ticketId: string,
  input: UpdatePlatformTicketInput,
): Promise<PlatformSupportTicketView> {
  return apiRequest<PlatformSupportTicketView>(`/admin/tickets/${ticketId}`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(input),
  });
}

export async function fetchAuditLogs(accessToken: string): Promise<AuditLogView[]> {
  return apiRequest<AuditLogView[]>('/admin/audit-logs', { accessToken });
}
