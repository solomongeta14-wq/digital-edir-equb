import { OrganizationRole, SystemRole } from '../types/roles.js';

export const PERMISSIONS = {
  SYSTEM_MANAGE: 'system:manage',
  ORG_CREATE: 'org:create',
  ORG_UPDATE: 'org:update',
  ORG_VIEW: 'org:view',
  MEMBER_MANAGE: 'member:manage',
  MEMBER_VIEW_SELF: 'member:view_self',
  FINANCE_VERIFY_PAYMENT: 'finance:verify_payment',
  FINANCE_VIEW_LEDGER: 'finance:view_ledger',
  FINANCE_SUBMIT_PAYMENT: 'finance:submit_payment',
  COMM_PUBLISH_NOTICE: 'comm:publish_notice',
  COMM_VIEW_NOTICE: 'comm:view_notice',
  EQUB_MANAGE_LOTTERY: 'equb:manage_lottery',
  EDIR_MANAGE_EVENTS: 'edir:manage_events',
  EDIR_REPORT_EVENT: 'edir:report_event',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const SYSTEM_ROLE_PERMISSIONS: Record<SystemRole, readonly Permission[]> = {
  [SystemRole.SUPER_ADMIN]: Object.values(PERMISSIONS),
  [SystemRole.USER]: [PERMISSIONS.ORG_CREATE, PERMISSIONS.MEMBER_VIEW_SELF],
};

export const ORG_ROLE_PERMISSIONS: Record<OrganizationRole, readonly Permission[]> = {
  [OrganizationRole.ADMIN]: [
    PERMISSIONS.ORG_UPDATE,
    PERMISSIONS.ORG_VIEW,
    PERMISSIONS.MEMBER_MANAGE,
    PERMISSIONS.MEMBER_VIEW_SELF,
    PERMISSIONS.FINANCE_VERIFY_PAYMENT,
    PERMISSIONS.FINANCE_VIEW_LEDGER,
    PERMISSIONS.FINANCE_SUBMIT_PAYMENT,
    PERMISSIONS.COMM_PUBLISH_NOTICE,
    PERMISSIONS.COMM_VIEW_NOTICE,
    PERMISSIONS.EQUB_MANAGE_LOTTERY,
    PERMISSIONS.EDIR_MANAGE_EVENTS,
    PERMISSIONS.EDIR_REPORT_EVENT,
  ],
  [OrganizationRole.TREASURER]: [
    PERMISSIONS.ORG_VIEW,
    PERMISSIONS.MEMBER_VIEW_SELF,
    PERMISSIONS.FINANCE_VERIFY_PAYMENT,
    PERMISSIONS.FINANCE_VIEW_LEDGER,
    PERMISSIONS.FINANCE_SUBMIT_PAYMENT,
    PERMISSIONS.COMM_VIEW_NOTICE,
    PERMISSIONS.EDIR_REPORT_EVENT,
  ],
  [OrganizationRole.SECRETARY]: [
    PERMISSIONS.ORG_VIEW,
    PERMISSIONS.MEMBER_VIEW_SELF,
    PERMISSIONS.FINANCE_SUBMIT_PAYMENT,
    PERMISSIONS.COMM_PUBLISH_NOTICE,
    PERMISSIONS.COMM_VIEW_NOTICE,
    PERMISSIONS.EDIR_MANAGE_EVENTS,
    PERMISSIONS.EDIR_REPORT_EVENT,
  ],
  [OrganizationRole.MEMBER]: [
    PERMISSIONS.ORG_VIEW,
    PERMISSIONS.MEMBER_VIEW_SELF,
    PERMISSIONS.FINANCE_SUBMIT_PAYMENT,
    PERMISSIONS.COMM_VIEW_NOTICE,
    PERMISSIONS.EDIR_REPORT_EVENT,
  ],
};

export function hasOrganizationPermission(
  role: OrganizationRole,
  permission: Permission,
): boolean {
  return ORG_ROLE_PERMISSIONS[role].includes(permission);
}
