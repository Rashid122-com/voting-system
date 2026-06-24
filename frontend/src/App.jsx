import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import AdminRoute from "./routes/AdminRoute";
import RegisterPage from "./pages/auth/RegisterPage";
import VerifyEmailPage from "./pages/auth/VerifyEmailPage";
import LoginPage from "./pages/auth/LoginPage";
import ElectionsListPage from "./pages/ElectionsListPage";
import ElectionDetailPage from "./pages/ElectionDetailPage";
import BallotPage from "./pages/BallotPage";
import NominatePage from "./pages/NominatePage";
import ResultsPage from "./pages/ResultsPage";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import AdminElectionFormPage from "./pages/admin/AdminElectionFormPage";
import AdminElectionDetailPage from "./pages/admin/AdminElectionDetailPage";
import AdminNominationReviewPage from "./pages/admin/AdminNominationReviewPage";
import AdminAuditLogPage from "./pages/admin/AdminAuditLogPage";
import AdminSecurityPage from "./pages/admin/AdminSecurityPage";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify" element={<VerifyEmailPage />} />
          <Route path="/login" element={<LoginPage />} />

          {/* ── Voter / student routes ─────────────────────────────────────── */}
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<ElectionsListPage />} />
            <Route path="/elections" element={<ElectionsListPage />} />
            <Route path="/elections/:id" element={<ElectionDetailPage />} />
            <Route path="/elections/:id/ballot" element={<BallotPage />} />
            <Route path="/elections/:id/nominate" element={<NominatePage />} />
            <Route path="/elections/:id/results" element={<ResultsPage />} />

            {/* ── Admin console (nested inside ProtectedRoute so session is
                 already guaranteed, AdminRoute only checks the role) ──────── */}
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/elections/new" element={<AdminElectionFormPage />} />
              <Route path="/admin/elections/:id" element={<AdminElectionDetailPage />} />
              <Route path="/admin/elections/:id/edit" element={<AdminElectionFormPage />} />
              <Route path="/admin/elections/:id/nominations" element={<AdminNominationReviewPage />} />
              <Route path="/admin/audit" element={<AdminAuditLogPage />} />
              <Route path="/admin/security" element={<AdminSecurityPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

