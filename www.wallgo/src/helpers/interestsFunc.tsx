import { api } from "../services/api";

type postType = 'posts' | 'reels';
type action = 'interested' | 'not_interested';
export type ContentPreferenceStatus = action;

export async function getContentPreference(
    type: postType,
    id: number
): Promise<ContentPreferenceStatus | null> {
    const res = await api.get(`/perference/${type}/${id}`, { withCredentials: true });
    if (!res.data.success) {
        throw new Error('Could not load content preference');
    }

    const status: unknown = res.data.status;
    if (status === null) {
        return null;
    }
    if (status === 'interested' || status === 'not_interested') {
        return status;
    }
    throw new Error('Invalid content preference response');
}

export async function interested(
    type: postType,
    action: action,
    id: number
): Promise<boolean> {
    try {
        const formData = new FormData();
        formData.append('postable_id', String(id));
        formData.append('postable_type', type);
        const res = await api.post(`/perference/${action}`, formData, { withCredentials: true, withXSRFToken: true });
        if (res.data.success) {
            return true;
        } else {
            return false;
        }
    } catch (error) {
        console.error(error || 'Something is wrong');
        return false;
    }
}