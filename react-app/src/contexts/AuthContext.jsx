import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { ref, get } from 'firebase/database';

const AuthContext = createContext();

export function useAuth() {
    return useContext(AuthContext);
}

function AppLoadingScreen() {
    return (
        <div
            role="status"
            aria-busy="true"
            className="min-h-screen bg-slate-50 dark:bg-[#0b1120] flex flex-col items-center justify-center gap-4 p-6"
        >
            <div className="w-14 h-14 rounded-2xl bg-cyan-700 text-white flex items-center justify-center shadow-md">
                <span className="material-symbols-outlined text-3xl" aria-hidden="true">local_hospital</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300 text-sm font-semibold">
                <span className="w-4 h-4 border-2 border-cyan-600/30 border-t-cyan-600 rounded-full animate-spin" />
                <span>NMU Clinic</span>
            </div>
        </div>
    );
}

export function AuthProvider({ children }) {
    const [currentUser, setCurrentUser] = useState(null);
    const [userRole, setUserRole] = useState(null);
    const [userProfile, setUserProfile] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Clear any legacy client-side mock session
        localStorage.removeItem('mockUser');

        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user) {
                try {
                    const snapshot = await get(ref(db, 'users/' + user.uid));
                    if (snapshot.exists()) {
                        const data = snapshot.val();
                        setUserRole(data.role);
                        setUserProfile(data);
                    }
                    setCurrentUser(user);
                } catch (error) {
                    console.error('Error fetching user data', error);
                }
            } else {
                setCurrentUser(null);
                setUserRole(null);
                setUserProfile(null);
            }
            setLoading(false);
        });

        return unsubscribe;
    }, []);

    const logout = async () => {
        await signOut(auth);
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
