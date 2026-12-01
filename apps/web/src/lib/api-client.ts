import type {
  AdminUpdateUserStatusInput,
  ApiResponse,
  AuthResult,
  AuthSessionInfo,
  AuthTokens,
  AuthUser,
  ChangePasswordInput,
  CreateInvitationInput,
  CreateOrganizationInput,
  ForgotPasswordInput,
  JoinRequestView,
  LoginInput,
  OrganizationDetail,
  OrganizationInvitationView,
  OrganizationMemberView,
  OrganizationSummary,
  PaginationMeta,
  RegisterInput,
  ResetPasswordInput,
  ReviewJoinRequestInput,
  SystemHealthStatus,
  SystemModuleDescriptor,
  UpdateMembershipRoleInput,
  UpdateOrganizationInput,
  UpdateProfileInput,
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
