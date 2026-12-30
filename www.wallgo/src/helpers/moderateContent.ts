
import type { TFunction } from 'i18next';
import { crumblet } from 'crumblet';
import { api, isAxiosError } from '../services/api';
import { goAlerts } from 'goalerts';

export type ModeratedContentType = 'post' | 'reel' | 'story' | 'comment';

export async function requestModeratedContentDeletion(
    type: ModeratedContentType,
    id: number,
    t: TFunction,
): Promise<boolean> {
    const result = await goAlerts.fire({
        target: document.querySelector<HTMLElement>('.modal.show'),
        title: t('adminModeration.deleteTitle', {
            type: t(`adminModeration.types.${type}`),
        }),
        inputs: [{
            name: 'reason',
            type: 'textarea',
            label: t('adminModeration.reason'),
            placeholder: t('adminModeration.reasonPlaceholder'),
            attributes: { maxlength: 355 },
        }],
        preConfirm: ({ reason }) => {
            if (!reason.trim()) throw new Error(t('adminModeration.reasonRequired'));
            return reason;
        },
        showCancel: true,
        confirmText: t('adminModeration.confirmDelete'),
        confirmColor: '#dc2626',
        cancelText: t('common.cancel'),
    });

    if (!result.isConfirmed) {
        return false;
    }

    const reason = result.value as string;

    try {
        const response = await api.delete(`/admin/content/${type}/${id}`, {
            data: { reason: reason.trim() },
        });
        if (!response.data.success) {
            throw new Error(response.data.message || t('adminModeration.deleteFailed'));
        }

        crumblet.success(t('adminModeration.deleteSuccess'));
        return true;
    } catch (error: unknown) {
        const message = isAxiosError<{ message?: string }>(error)
            ? error.response?.data?.message
            : error instanceof Error ? error.message : undefined;
        crumblet.error(message || t('adminModeration.deleteFailed'));
        return false;
    }
}
