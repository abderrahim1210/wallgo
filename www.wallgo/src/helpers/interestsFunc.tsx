import { api } from "../services/api";

type postType = 'posts' | 'reels';
type action = 'interested' | 'not_interested';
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