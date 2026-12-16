import axios from 'axios';
import type { TFunction } from 'i18next';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';
import { api } from '../services/api';

export type ModeratedContentType = 'post' | 'reel' | 'story' | 'comment';

export async function requestModeratedContentDeletion(
    type: ModeratedContentType,
    id: number,
    t: TFunction,
): Promise<boolean> {
    const result = await Swal.fire<string>({
        target: document.querySelector<HTMLElement>('.modal.show') ?? document.body,
        title: t('adminModeration.deleteTitle', {
            type: t(`adminModeration.types.${type}`),
        }),
        input: 'textarea',
        inputLabel: t('adminModeration.reason'),
        inputPlaceholder: t('adminModeration.reasonPlaceholder'),
        inputAttributes: { maxlength: '355' },
        inputValidator: (value) => value?.trim()
            ? undefined
            : t('adminModeration.reasonRequired'),
        showCancelButton: true,
        confirmButtonText: t('adminModeration.confirmDelete'),
        confirmButtonColor: '#dc2626',
        cancelButtonText: t('common.cancel'),
    });

    if (!result.isConfirmed || !result.value) {
        return false;
    }

    try {
        const response = await api.delete(`/admin/content/${type}/${id}`, {
            data: { reason: result.value.trim() },
        });
        if (!response.data.success) {
            throw new Error(response.data.message || t('adminModeration.deleteFailed'));
        }

        toast.success(t('adminModeration.deleteSuccess'));
        return true;
    } catch (error: unknown) {
        const message = axios.isAxiosError<{ message?: string }>(error)
            ? error.response?.data?.message
            : error instanceof Error ? error.message : undefined;
        toast.error(message || t('adminModeration.deleteFailed'));
        return false;
    }
}
