import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { AdminRoute } from "./routes/AdminRoute";
import { ClientLayout } from "./layouts/ClientLayout";
import { AdminLayout } from "./layouts/AdminLayout";
import { HomePage } from "./features/client/HomePage";
import { DogsPage } from "./features/client/DogsPage";
import { MatchQuizPage } from "./features/client/MatchQuizPage";
import { LegislationPage } from "./features/client/LegislationPage";
import { MyRequestsPage } from "./features/client/MyRequestsPage";
import { DashboardPage } from "./features/admin/DashboardPage";
import { AdminRequestsPage } from "./features/admin/AdminRequestsPage";
import { AdminEventsPage } from "./features/admin/AdminEventsPage";
import { AdminStoriesPage } from "./features/admin/AdminStoriesPage";
import { AdminAIConfigPage } from "./features/admin/AdminAIConfigPage";
import { AdminStatsPage } from "./features/admin/AdminStatsPage";
import LoginPage from "./features/client/LoginPage";
import RegisterPage from "./features/client/RegisterPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Client Routes */}
          <Route element={<ClientLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/caini" element={<DogsPage />} />
            <Route path="/potrivire" element={<MatchQuizPage />} />
            <Route path="/legislatie" element={<LegislationPage />} />
            <Route path="/cererile-mele" element={<MyRequestsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Admin Routes (Protected) */}
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="cereri" element={<AdminRequestsPage />} />
              <Route path="evenimente" element={<AdminEventsPage />} />
              <Route path="povesti" element={<AdminStoriesPage />} />
              <Route path="ai" element={<AdminAIConfigPage />} />
              <Route path="statistici" element={<AdminStatsPage />} />
            </Route>
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}