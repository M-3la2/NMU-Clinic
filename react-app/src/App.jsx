import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { Toaster } from 'react-hot-toast';
import ErrorBoundary from './components/ErrorBoundary';

// Route-level code splitting for faster initial loads
const LandingPage = lazy(() => import('./pages/public/LandingPage'));
const Login = lazy(() => import('./pages/auth/Login'));
const WaitingRoomDisplay = lazy(() => import('./pages/public/WaitingRoomDisplay'));
const MessagesPage = lazy(() => import('./pages/shared/MessagesPage'));
const LabVaultPage = lazy(() => import('./pages/shared/LabVaultPage'));
const ReceptionistLayout = lazy(() => import('./layouts/ReceptionistLayout'));

const DoctorLayout = lazy(() => import('./layouts/DoctorLayout'));
const DoctorDashboard = lazy(() => import('./pages/doctor/DoctorDashboard'));
const DoctorPatients = lazy(() => import('./pages/doctor/DoctorPatients'));
const DoctorSchedule = lazy(() => import('./pages/doctor/DoctorSchedule'));
const DoctorRecords = lazy(() => import('./pages/doctor/DoctorRecords'));
const DoctorProfile = lazy(() => import('./pages/doctor/DoctorProfile'));
const DoctorSettings = lazy(() => import('./pages/doctor/DoctorSettings'));

const ManagerLayout = lazy(() => import('./layouts/ManagerLayout'));
const ManagerDashboard = lazy(() => import('./pages/manager/ManagerDashboard'));
const ManagerAddUser = lazy(() => import('./pages/manager/ManagerAddUser'));
const ManagerPatients = lazy(() => import('./pages/manager/ManagerPatients'));
const ManagerAppointments = lazy(() => import('./pages/manager/ManagerAppointments'));
const ManagerInventory = lazy(() => import('./pages/manager/ManagerInventory'));
const ManagerReports = lazy(() => import('./pages/manager/ManagerReports'));
const ManagerSettings = lazy(() => import('./pages/manager/ManagerSettings'));
const ManagerDoctors = lazy(() => import('./pages/manager/ManagerDoctors'));
const ManagerOrders = lazy(() => import('./pages/manager/ManagerOrders'));
const ManagerAuditLog = lazy(() => import('./pages/manager/ManagerAuditLog'));

const PatientLayout = lazy(() => import('./layouts/PatientLayout'));
const PatientDashboard = lazy(() => import('./pages/patient/PatientDashboard'));
const PatientAppointments = lazy(() => import('./pages/patient/PatientAppointments'));
const PatientRecords = lazy(() => import('./pages/patient/PatientRecords'));
const PatientPharmacy = lazy(() => import('./pages/patient/PatientPharmacy'));
const PatientInvoices = lazy(() => import('./pages/patient/PatientInvoices'));
const PatientProfile = lazy(() => import('./pages/patient/PatientProfile'));

function RouteLoader() {
    return (
        <div className="min-h-[60vh] flex items-center justify-center">
            <span className="w-7 h-7 border-2 border-[#2E7EB8]/30 border-t-[#2E7EB8] rounded-full animate-spin" />
        </div>
    );
}

const ProtectedRoute = ({ children, allowedRole }) => {
    const { currentUser, userRole } = useAuth();
    if (!currentUser) return <Navigate to="/login" replace />;
    if (allowedRole && userRole !== allowedRole) return <Navigate to="/login" replace />;
    return children;
};

function AppRoutes() {
    return (
        <Suspense fallback={<RouteLoader />}>
            <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<Login />} />
                <Route path="/display" element={<WaitingRoomDisplay />} />

                {/* Doctor Routes — all 10 CareSync sections + messages & profile */}
                <Route
                    path="/doctor"
                    element={
                        <ProtectedRoute allowedRole="doctor">
                            <DoctorLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<DoctorDashboard />} />
                    <Route path="schedule" element={<DoctorSchedule />} />
                    <Route path="patients" element={<DoctorPatients />} />
                    <Route path="records" element={<DoctorRecords />} />
                    <Route path="calendar" element={<ManagerAppointments />} />
                    <Route path="pharmacy" element={<ManagerOrders />} />
                    <Route path="billing" element={<ManagerReports />} />
                    <Route path="labs" element={<LabVaultPage />} />
                    <Route path="analytics" element={<ManagerReports />} />
                    <Route path="messages" element={<MessagesPage />} />
                    <Route path="profile" element={<DoctorProfile />} />
                    <Route path="settings" element={<DoctorSettings />} />
                </Route>

                {/* Manager Routes — all 10 CareSync sections + inventory, add-user, audit-log */}
                <Route
                    path="/manager"
                    element={
                        <ProtectedRoute allowedRole="manager">
                            <ManagerLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<ManagerDashboard />} />
                    <Route path="appointments" element={<ManagerAppointments />} />
                    <Route path="patients" element={<ManagerPatients />} />
                    <Route path="records" element={<DoctorRecords />} />
                    <Route path="doctors" element={<ManagerDoctors />} />
                    <Route path="orders" element={<ManagerOrders />} />
                    <Route path="inventory" element={<ManagerInventory />} />
                    <Route path="reports" element={<ManagerReports />} />
                    <Route path="labs" element={<LabVaultPage />} />
                    <Route path="analytics" element={<ManagerReports />} />
                    <Route path="add-user" element={<ManagerAddUser />} />
                    <Route path="audit-log" element={<ManagerAuditLog />} />
                    <Route path="settings" element={<ManagerSettings />} />
                </Route>

                {/* Patient Routes */}
                <Route
                    path="/patient"
                    element={
                        <ProtectedRoute allowedRole="patient">
                            <PatientLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<PatientDashboard />} />
                    <Route path="appointments" element={<PatientAppointments />} />
                    <Route path="records" element={<PatientRecords />} />
                    <Route path="labs" element={<LabVaultPage />} />
                    <Route path="pharmacy" element={<PatientPharmacy />} />
                    <Route path="invoices" element={<PatientInvoices />} />
                    <Route path="messages" element={<MessagesPage />} />
                    <Route path="profile" element={<PatientProfile />} />
                </Route>

                {/* Receptionist Routes */}
                <Route
                    path="/receptionist"
                    element={
                        <ProtectedRoute allowedRole="receptionist">
                            <ReceptionistLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route index element={<Navigate to="appointments" replace />} />
                    <Route path="appointments" element={<ManagerAppointments />} />
                    <Route path="patients" element={<ManagerPatients />} />
                    <Route path="reconciliation" element={<ManagerReports />} />
                    <Route path="add-user" element={<ManagerAddUser />} />
                </Route>

                <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
        </Suspense>
    );
}

export default function App() {
    return (
        <ErrorBoundary>
            <LanguageProvider>
                <AuthProvider>
                    <Toaster
                        position="top-center"
                        reverseOrder={false}
                        toastOptions={{
                            className: 'text-sm font-semibold rounded-xl shadow-lg',
                            duration: 3500,
                        }}
                    />
                    <Router>
                        <AppRoutes />
                    </Router>
                </AuthProvider>
            </LanguageProvider>
        </ErrorBoundary>
    );
}
