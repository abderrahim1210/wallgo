
import React from 'react'
import { api } from '../services/api';

interface useFollowProps {
    id?: number;
    setFollow?: React.Dispatch<React.SetStateAction<boolean>>;
}

export const useFollow = ({ setFollow } : useFollowProps = {}) => {
    const add_follow = async (following_id: number) => {
        try {
            const res = await api.post(`/add_follow`, { following_id: following_id }, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) {
                if (setFollow){
                    setFollow((prev) => !prev);
                }
            }
        } catch (err: any) {
            console.error(err?.response?.data);
        }
    }
    return { add_follow }
}
