import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { setActiveClinicId } from '../services/supabaseDb';

const AuthContext = createContext();

export function useAuth() {
    return useContext(AuthContext);
}

function AppLoadingScreen() {
    return (
        <div
            role="status"
            aria-busy="true"
            className="min-h-screen bg-[#F3F6FA] dark:bg-[#090F1A] flex flex-col items-center justify-center gap-4 p-6"
        >
            <div className="w-14 h-14 rounded-2xl bg-white dark:bg-slate-800 p-2 flex items-center justify-center shadow-md border border-slate-200/70 dark:border-slate-700">
                <img src="/logo.png" alt="PulseDesk" className="w-full h-full object-contain" />
            </div>
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300 text-sm font-semibold">
                <span className="w-4 h-4 border-2 border-[#2E7EB8]/30 border-t-[#2E7EB8] rounded-full animate-spin" />
                <span>PulseDesk</span>
            </div>
        </div>
    );
}

export function AuthProvider({ children }) {
    const [currentUser, setCurrentUser] = useState(null);
    const [userRole, setUserRole] = useState(null);
    const [userProfile, setUserProfile] = useState(null);
    const [loading, setLoading] = useState(true);

    const loadUserProfile = async (supaUser) => {
        if (!supaUser || !supabase) {
            setActiveClinicId(null);
            setCurrentUser(null);
            setUserRole(null);
            setUserProfile(null);
            return;
        }

        try {
            const { data } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', supaUser.id)
                .maybeSingle();

            if (data) {
                setActiveClinicId(data.clinic_id);
                setUserRole(data.role);
                setUserProfile({
                    id: data.id,
                    clinicId: data.clinic_id,
                    role: data.role,
                    fullName: data.full_name,
                    email: data.email,
                    phone: data.phone || '',
                    specialization: data.specialization || '',
                    commissionRate: Number(data.commission_rate ?? 30),
                    allergies: data.allergies || '',
                    chronicConditions: data.chronic_conditions || '',
                    birthDate: data.birth_date || '',
                    address: data.address || '',
                    bio: data.bio || '',
                });
            }
            // Expose `.uid` alias alongside `.id` for full compatibility across all pages
            setCurrentUser({ ...supaUser, uid: supaUser.id });
        } catch (error) {
            console.error('Error loading Supabase profile:', error);
        }
    };

    useEffect(() => {
        localStorage.removeItem('mockUser');

        if (!supabase) {
            setLoading(false);
            return;
        }

        let mounted = true;
        supabase.auth.getSession().then(async ({ data: { session } }) => {
            if (!mounted) return;
            await loadUserProfile(session?.user || null);
            if (mounted) setLoading(false);
        });

        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
            if (!mounted) return;
            await loadUserProfile(session?.user || null);
            if (mounted) setLoading(false);
        });

        return () => {
            mounted = false;
            subscription.unsubscribe();
        };
    }, []);

    const logout = async () => {
        if (supabase) await supabase.auth.signOut();
        setActiveClinicId(null);
        setCurrentUser(null);
        setUserRole(null);
        setUserProfile(null);
    };

    const value = {
        currentUser,
        userRole,
        userProfile,
        logout,
    };

    return (
        <AuthContext.Provider value={value}>
            {loading ? <AppLoadingScreen /> : children}
        </AuthContext.Provider>
    );
}
