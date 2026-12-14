import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { Spinner } from './components/UI';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { JobsPage } from './pages/JobsPage';
import { TalentPage } from './pages/TalentPage';
import { ProposalsPage } from './pages/ProposalsPage';
import { ContractsPage } from './pages/ContractsPage';
import { FilesPage } from './pages/FilesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { ChatPage } from './pages/ChatPage';
import { DisputesPage } from './pages/DisputesPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { PaymentResultPage } from './pages/PaymentResultPage';
import { InvitationsPage } from './pages/InvitationsPage';
import { AdminPage } from './pages/AdminPage';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Checking session..." />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Checking permissions..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'ADMIN') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  return <Navigate to={user ? '/dashboard' : '/jobs'} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<HomeRedirect />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/jobs" element={<JobsPage />} />
                <Route path="/talent" element={<TalentPage />} />
                <Route path="/payment/success" element={<PaymentResultPage success={true} />} />
                <Route path="/payment/cancel" element={<PaymentResultPage success={false} />} />
                <Route
                  path="/dashboard"
                  element={
                    <RequireAuth>
                      <DashboardPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/proposals"
                  element={
                    <RequireAuth>
                      <ProposalsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/invitations"
                  element={
                    <RequireAuth>
                      <InvitationsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/contracts"
                  element={
                    <RequireAuth>
                      <ContractsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/chat"
                  element={
                    <RequireAuth>
                      <ChatPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/payments"
                  element={
                    <RequireAuth>
                      <PaymentsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/disputes"
                  element={
                    <RequireAuth>
                      <DisputesPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/files"
                  element={
                    <RequireAuth>
                      <FilesPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/notifications"
                  element={
                    <RequireAuth>
                      <NotificationsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <RequireAuth>
                      <ProfilePage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <RequireAdmin>
                      <AdminPage />
                    </RequireAdmin>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
