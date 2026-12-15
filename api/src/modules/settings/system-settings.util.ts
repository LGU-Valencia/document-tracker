/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * System settings are stored in four small tables (core, documents, mail, security) that share the key "default".
 * The rest of the app still works with ONE flat object, exactly like before, so nothing else had to change.
 */
export type FlatSystemSettings = Record<string, any>;

export const SETTING_ID = 'default';
export const SETTING_INCLUDE = { documents: true, mail: true, security: true } as const;

export const CORE_KEYS = [
  'systemName', 'organizationName', 'organizationLogoUrl', 'contactEmail', 'contactPhone', 'contactAddress',
  'language', 'dateFormat', 'timezone',
];
export const DOCUMENT_KEYS = [
  'trackingPrefix', 'trackingYearFormat', 'trackingNumberPadding', 'defaultDocumentPriority', 'maxAttachmentSizeMb',
  'allowedAttachmentTypes', 'documentRegistrationPrefs', 'autoArchiveEnabled', 'autoArchiveDays', 'retentionPolicyDays',
];
export const MAIL_KEYS = [
  'smtpHost', 'smtpPort', 'smtpSecure', 'smtpUser', 'smtpPass', 'smtpFromEmail', 'smtpFromName', 'emailNotificationsEnabled',
];
export const SECURITY_KEYS = [
  'passwordMinLength', 'passwordRequireUppercase', 'passwordRequireLowercase', 'passwordRequireNumber',
  'passwordRequireSymbol', 'sessionTimeoutMinutes', 'loginAttemptLimit', 'loginLockoutMinutes',
];

const DEFAULTS: Record<string, any> = {
  trackingPrefix: 'DMS', trackingYearFormat: 'YYYY', trackingNumberPadding: 4, defaultDocumentPriority: 'normal',
  maxAttachmentSizeMb: 25, allowedAttachmentTypes: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'png', 'jpg', 'jpeg'],
  documentRegistrationPrefs: null, autoArchiveEnabled: true, autoArchiveDays: 7, retentionPolicyDays: 365,
  smtpHost: null, smtpPort: 587, smtpSecure: false, smtpUser: null, smtpPass: null, smtpFromEmail: null,
  smtpFromName: null, emailNotificationsEnabled: true,
  passwordMinLength: 8, passwordRequireUppercase: true, passwordRequireLowercase: true, passwordRequireNumber: true,
  passwordRequireSymbol: false, sessionTimeoutMinutes: 480, loginAttemptLimit: 5, loginLockoutMinutes: 15,
};

/** core row (+ its 3 child rows) -> the old flat object */
export function flattenSetting(row: any): FlatSystemSettings | null {
  if (!row) return null;
  const { documents, mail, security, ...core } = row;
  const strip = (o: any) => {
    if (!o) return {};
    const { settingId, ...rest } = o;
    return rest;
  };
  return { ...DEFAULTS, ...core, ...strip(documents), ...strip(mail), ...strip(security) };
}

/** Same as the old `systemSetting.findUnique({ where: { id: 'default' } })`, but joined into one flat object. */
export async function loadSystemSettings(prisma: any): Promise<FlatSystemSettings | null> {
  const row = await prisma.systemSetting.findUnique({ where: { id: SETTING_ID }, include: SETTING_INCLUDE });
  return flattenSetting(row);
}

/** Pick only the given keys out of a flat patch. */
export function pick(source: Record<string, any>, keys: string[]): Record<string, any> {
  const out: Record<string, any> = {};
  for (const k of keys) if (source[k] !== undefined) out[k] = source[k];
  return out;
}
