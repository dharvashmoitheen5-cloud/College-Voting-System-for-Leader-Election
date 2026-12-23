import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/common/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import PublicLayout from './layouts/PublicLayout';
import AdminLayout from './layouts/AdminLayout';
import StudentLayout from './layouts/StudentLayout';
import ProtectedRoute from './routes/ProtectedRoute';

import HomePage from './pages/public/HomePage';
import AboutPage from './pages/public/AboutPage';
import LoginPage from './pages/public/LoginPage';
import ErrorPage from './pages/public/ErrorPage';

import ChangePasswordPage from './pages/student/ChangePasswordPage';
import StudentDashboardPage from './pages/student/StudentDashboardPage';
import StudentProfilePage from './pages/student/StudentProfilePage';
import VotePage from './pages/student/VotePage';
import VoteSuccessPage from './pages/student/VoteSuccessPage';
import PublishedResultsPage from './pages/student/PublishedResultsPage';

import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import ManageStudentsPage from './pages/admin/ManageStudentsPage';
import UploadStudentsPage from './pages/admin/UploadStudentsPage';
import ManageAdminsPage from './pages/admin/ManageAdminsPage';
import ManageElectionsPage from './pages/admin/ManageElectionsPage';
import ManageCandidatesPage from './pages/admin/ManageCandidatesPage';
import AdminResultsPage from './pages/admin/AdminResultsPage';
import AuditLogsPage from './pages/admin/AuditLogsPage';

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Routes */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/403" element={<ErrorPage code={403} />} />
                <Route path="/500" element={<ErrorPage code={500} />} />

                {/* Authenticated Password Change */}
                <Route element={<ProtectedRoute allowPasswordChange />}>
                  <Route path="/change-password" element={<ChangePasswordPage />} />
                </Route>

                <Route path="*" element={<ErrorPage code={404} />} />
              </Route>

              {/* Student Routes with Glassy Sidebar */}
              <Route element={<ProtectedRoute allowedRole="student" />}>
                <Route path="/student" element={<StudentLayout />}>
                  <Route index element={<Navigate to="/student/dashboard" replace />} />
                  <Route path="dashboard" element={<StudentDashboardPage />} />
                  <Route path="profile" element={<StudentProfilePage />} />
                  <Route path="vote/:electionId" element={<VotePage />} />
                  <Route path="vote/success" element={<VoteSuccessPage />} />
                  <Route path="results/:electionId" element={<PublishedResultsPage />} />
                </Route>
                <Route path="/dashboard" element={<Navigate to="/student/dashboard" replace />} />
              </Route>

              {/* Admin Routes with Glassy Sidebar */}
              <Route element={<ProtectedRoute allowedRole="admin" />}>
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminDashboardPage />} />
                  <Route path="students" element={<ManageStudentsPage />} />
                  <Route path="students/upload" element={<UploadStudentsPage />} />
                  <Route path="admins" element={<ManageAdminsPage />} />
                  <Route path="elections" element={<ManageElectionsPage />} />
                  <Route path="candidates" element={<ManageCandidatesPage />} />
                  <Route path="results/:electionId" element={<AdminResultsPage />} />
                  <Route path="audit" element={<AuditLogsPage />} />
                </Route>
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
