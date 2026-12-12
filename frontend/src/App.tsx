import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { AdminRoute } from "./routes/AdminRoute";
import { ClientLayout } from "./layouts/ClientLayout";
import { AdminLayout } from "./layouts/AdminLayout";
import { HomePage } from "./features/client/HomePage";
import { DogsPage } from "./features/client/DogsPage";
import { DashboardPage } from "./features/admin/DashboardPage";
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
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Admin Routes (Protected) */}
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<DashboardPage />} />
            </Route>
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}