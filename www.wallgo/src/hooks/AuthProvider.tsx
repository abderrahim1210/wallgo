import { useQuery } from "@tanstack/react-query";
import { getUser, isAxiosError } from "../services/api";
import React, { createContext, useContext } from "react";
import { clearUserCache } from "../services/queryClient";

interface AuthProviderType {
    user: any;
    loading: boolean;
}

const fetchUser = async () => {
    try {
        return await getUser();
    } catch (err) {
        if (isAxiosError(err) && err.response?.status === 401) {
            clearUserCache();
            return null;
        }
        throw err;
    }
};

const AuthContext = createContext<AuthProviderType | null>(null);
export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const { data, isPending } = useQuery({
        queryKey: ['user'],
        queryFn: fetchUser,
        staleTime: Infinity,
        refetchOnMount: 'always',
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        retry: false,
    });

    return (
        <AuthContext.Provider value={{ user:data || null, loading: isPending }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);