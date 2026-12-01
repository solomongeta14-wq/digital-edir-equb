import type { SupportedLocale } from '@equb-edir/shared';

export interface FoundationMessages {
  brandName: string;
  tagline: string;
  heroTitle: string;
  heroDescription: string;
  statusOnline: string;
  statusOffline: string;
  statusChecking: string;
  databaseLabel: string;
  environmentLabel: string;
  roadmapTitle: string;
  roadmapSubtitle: string;
  moduleActive: string;
  modulePlanned: string;
  retryButton: string;
  footerCopyright: string;
  navHome: string;
  navLogin: string;
  navRegister: string;
  navProfile: string;
  navAdminUsers: string;
  navLogout: string;
  loginTitle: string;
  registerTitle: string;
  forgotPasswordTitle: string;
  profileTitle: string;
  sessionsTitle: string;
  adminUsersTitle: string;
  navOrganizations: string;
  organizationsTitle: string;
  navDashboard: string;
  dashboardTitle: string;
  paymentsTitle: string;
  notificationsTitle: string;
}

const DICTIONARY: Record<SupportedLocale, FoundationMessages> = {
  en: {
    brandName: 'Digital Equb & Edir',
    tagline: 'Community Savings & Mutual Support Platform',
    heroTitle: 'Trusted Digital Infrastructure for Equb & Edir',
    heroDescription:
      'A secure, transparent, mobile-first platform built to manage community savings cycles, member contributions, payouts, and mutual-support events.',
    statusOnline: 'API Connected',
    statusOffline: 'API Unreachable',
    statusChecking: 'Checking API...',
    databaseLabel: 'Database',
    environmentLabel: 'Environment',
    roadmapTitle: 'Platform Architecture & Module Roadmap',
    roadmapSubtitle: 'Incremental, verified delivery across 12 core system modules.',
    moduleActive: 'Active',
    modulePlanned: 'Planned',
    retryButton: 'Retry Connection',
    footerCopyright: 'Digital Equb & Edir Management System. Built for reliability and trust.',
    navHome: 'Home',
    navLogin: 'Sign In',
    navRegister: 'Register',
    navProfile: 'Profile',
    navAdminUsers: 'Users',
    navLogout: 'Sign Out',
    loginTitle: 'Sign in to your account',
    registerTitle: 'Create your Equb & Edir account',
    forgotPasswordTitle: 'Reset your password',
    profileTitle: 'Profile & Security Settings',
    sessionsTitle: 'Active Sessions',
    adminUsersTitle: 'User Directory (Super Admin)',
    navOrganizations: 'Organizations',
    organizationsTitle: 'Equb & Edir Organizations',
    navDashboard: 'Dashboard',
    dashboardTitle: 'Member Dashboard',
    paymentsTitle: 'Payments & Receipts',
    notificationsTitle: 'Notification Center',
  },
  am: {
    brandName: 'ዲጂታል እቁብ እና እድር',
    tagline: 'የማህበረሰብ ቁጠባ እና መረዳጃ መድረክ',
    heroTitle: 'ታማኝ ዲጂታል የእቁብ እና የእድር አስተዳደር ስርዓት',
    heroDescription:
      'የማህበረሰብ ቁጠባ ዙሮችን፣ የአባላት መዋጮዎችን፣ ክፍያዎችን እና የእድር ማህበራዊ ድጋፍ ተግባራትን በግልጽነት እና በደህንነት ለማስተዳደር የተገነባ።',
    statusOnline: 'ኤፒአይ ተገናኝቷል',
    statusOffline: 'ኤፒአይ አልተገኘም',
    statusChecking: 'በመፈተሽ ላይ...',
    databaseLabel: 'ዳታቤዝ',
    environmentLabel: 'አካባቢ',
    roadmapTitle: 'የስርዓቱ መዋቅር እና የሞጁሎች ዕቅድ',
    roadmapSubtitle: 'በ12 ዋና ዋና ሞጁሎች የተከፋፈለ ደረጃ በደረጃ ግንባታ።',
    moduleActive: 'ንቁ',
    modulePlanned: 'የታቀደ',
    retryButton: 'እንደገና ሞክር',
    footerCopyright: 'ዲጂታል እቁብ እና እድር አስተዳደር ስርዓት። ለታማኝነት እና ለቀላል አጠቃቀም የተዘጋጀ።',
    navHome: 'መነሻ',
    navLogin: 'ግባ',
    navRegister: 'ተመዝገብ',
    navProfile: 'መገለጫ',
    navAdminUsers: 'ተጠቃሚዎች',
    navLogout: 'ውጣ',
    loginTitle: 'ወደ መለያዎ ይግቡ',
    registerTitle: 'አዲስ መለያ ይፍጠሩ',
    forgotPasswordTitle: 'የይለፍ ቃል ዳግም ያስጀምሩ',
    profileTitle: 'የግል መገለጫ እና ደህንነት',
    sessionsTitle: 'ንቁ መግቢያዎች',
    adminUsersTitle: 'የተጠቃሚዎች ዝርዝር',
    navOrganizations: 'ማህበራት',
    organizationsTitle: 'የእቁብ እና የእድር ማህበራት',
    navDashboard: 'ዳሽቦርድ',
    dashboardTitle: 'የአባል ዳሽቦርድ',
    paymentsTitle: 'ክፍያዎች እና ደረሰኞች',
    notificationsTitle: 'ማሳወቂያዎች',
  },
};

export function getMessages(locale: SupportedLocale): FoundationMessages {
  return DICTIONARY[locale] ?? DICTIONARY.en;
}
