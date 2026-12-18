import { lazy } from "react";
import { Outlet, Route, Routes } from "react-router-dom";
import { AdminAuthProvider, AdminGuard } from "./AdminAuthContext";

const AdminLoginPage = lazy(() => import("./AdminLoginPage").then((m) => ({ default: m.AdminLoginPage })));
const AdminLayout = lazy(() => import("./AdminLayout").then((m) => ({ default: m.AdminLayout })));
const AdminDashboardPage = lazy(() => import("./AdminDashboardPage").then((m) => ({ default: m.AdminDashboardPage })));
const AdminMediaPage = lazy(() => import("./AdminMediaPage").then((m) => ({ default: m.AdminMediaPage })));
const AdminEnquiriesPage = lazy(() => import("./AdminEnquiriesPage").then((m) => ({ default: m.AdminEnquiriesPage })));
const AdminContentPage = lazy(() => import("./AdminContentPage").then((m) => ({ default: m.AdminContentPage })));
const AdminVenuePage = lazy(() => import("./AdminVenuePage").then((m) => ({ default: m.AdminVenuePage })));
const AdminSettingsPage = lazy(() => import("./AdminSettingsPage").then((m) => ({ default: m.AdminSettingsPage })));

function AdminRoot() {
  return (
    <AdminAuthProvider>
      <Outlet />
    </AdminAuthProvider>
  );
}

export function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AdminRoot />}>
        <Route path="login" element={<AdminLoginPage />} />
        <Route
          element={
            <AdminGuard>
              <AdminLayout />
            </AdminGuard>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="media" element={<AdminMediaPage />} />
          <Route path="enquiries" element={<AdminEnquiriesPage />} />
          <Route path="content" element={<AdminContentPage />} />
          <Route path="venue" element={<AdminVenuePage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
