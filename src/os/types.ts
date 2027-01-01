export type OsRole = 'owner' | 'admin' | 'moderator' | 'user';
export type OsDeviceMode = 'desktop' | 'mobile';

export interface OsUser {
  userId: string;
  username: string;
  role: OsRole;
  banned: boolean;
  banReason: string;
  suspendedUntil?: string;
  warningCount: number;
  preferredMode: OsDeviceMode | null;
  workspaceJson: OsWorkspaceSettings;
  createdAt: string;
  lastLoginAt: string;
}

export interface OsWorkspaceSettings {
  pinnedIds?: string[];
  accentColor?: string;
  wallpaperPreset?: 'default' | 'matte' | 'carbon';
  ageVerified?: boolean;
  desktopIconSize?: 'sm' | 'md';
  appOrder?: string[];
  windowPositions?: Record<string, { x: number; y: number; w: number; h: number }>;
}

export interface OsStats {
  totalUsers: number;
  totalApps: number;
  ownerClaimed: boolean;
  supabaseConfigured?: boolean;
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
  disabledApps?: string[];
  inviteOnly?: boolean;
}

export interface OsInviteCode {
  code: string;
  createdBy: string;
  createdAt: string;
  maxUses: number;
  usedCount: number;
  active: boolean;
  note: string;
}

export interface OsSystemSettings {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  disabledApps: string[];
  inviteOnly: boolean;
}

export interface OsStoreApp {
  id: string;
  name: string;
  description: string;
  authorId: string;
  authorName: string;
  category: string;
  version: string;
  icon: string;
  code: string;
  isAdult: boolean;
  reviewStatus: 'approved' | 'rejected' | 'hidden';
  reviewNote: string;
  downloads: number;
  createdAt: string;
  updatedAt: string;
  installedVersion?: string | null;
}

export interface OsDraft {
  id: string;
  name: string;
  description: string;
  category: string;
  version: string;
  icon: string;
  code: string;
  isAdult: boolean;
  updatedAt: string;
}

export interface OsReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: 'app' | 'user' | 'content' | 'other';
  targetId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolutionNote: string;
  resolvedBy: string;
  createdAt: string;
  resolvedAt: string;
}

export interface OsLogEntry {
  id: string;
  actorId: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface OsWindowState {
  id: string;
  appId: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  minimized: boolean;
  maximized: boolean;
  customApp?: OsStoreApp;
}

export type OsAppCategory = 'media' | 'social' | 'system' | 'tools' | 'web';

export interface OsAppDefinition {
  id: string;
  title: string;
  category: OsAppCategory;
  defaultW: number;
  defaultH: number;
  minW: number;
  minH: number;
  description: string;
  nonGasOnly?: boolean;
  minRole?: OsRole;
}
