import type { TFunction } from 'i18next';

export function formatNotificationMessage(t: TFunction, data: any): string {
  if (!data) return '';

  if (data?.message_key) {
    const rawParams = { ...(data.message_params ?? {}) };

    const translated = t(data.message_key, {
      ...rawParams,
      defaultValue: data.message ?? '',
    });

    return typeof translated === 'string' ? translated : String(translated ?? '');
  }

  return String(data?.message ?? '');
}