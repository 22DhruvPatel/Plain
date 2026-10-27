import { Navigate, Route, Routes } from "react-router-dom";
import { RoleRoute } from "./components/routing/RoleRoute.tsx";
import { AuthRoutes } from "./pages/auth/AuthRoutes.tsx";
import LandingPage from "./pages/landing/LandingPage.tsx";
import NewRequestPage from "./pages/customer/NewRequestPage.tsx";
import BusinessPage from "./pages/customer/BusinessPage.tsx";
import RequestDetailsPage from "./pages/customer/RequestDetailsPage.tsx";
import RequestsPage from "./pages/customer/RequestsPage.tsx";
import ServicesPage from "./pages/customer/ServicesPage.tsx";
import { AdminRoutes } from "./pages/admin/AdminRoutes.tsx";
import TechnicianRequestsPage from "./pages/technician/RequestsPage.tsx";
import TechnicianRequestDetailsPage from "./pages/technician/RequestDetailsPage.tsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/sign-up" element={<AuthRoutes />} />
      <Route path="/sign-in" element={<AuthRoutes />} />
      <Route path="/auth/callback" element={<AuthRoutes />} />
      <Route path="/customer" element={<Navigate to="/customer/services" replace />} />
      <Route path="/customer/services" element={
        <RoleRoute allowedRole="Customer"><ServicesPage /></RoleRoute>
      } />
      <Route path="/customer/business" element={
        <RoleRoute allowedRole="Customer"><BusinessPage /></RoleRoute>
      } />
      <Route path="/customer/requests" element={
        <RoleRoute allowedRole="Customer"><RequestsPage /></RoleRoute>
      } />
      <Route path="/customer/requests/new" element={
        <RoleRoute allowedRole="Customer"><NewRequestPage /></RoleRoute>
      } />
      <Route path="/customer/requests/:requestId" element={
        <RoleRoute allowedRole="Customer"><RequestDetailsPage /></RoleRoute>
      } />
      <Route path="/admin" element={<Navigate to="/admin/requests" replace />} />
      <Route path="/admin/requests" element={<AdminRoutes />} />
      <Route path="/technician" element={<Navigate to="/technician/requests" replace />} />
      <Route path="/technician/requests" element={
        <RoleRoute allowedRole="Technician"><TechnicianRequestsPage /></RoleRoute>
      } />
      <Route path="/technician/requests/:requestId" element={
        <RoleRoute allowedRole="Technician"><TechnicianRequestDetailsPage /></RoleRoute>
      } />
      <Route path="*" element={<main className="empty-state"><h1>Page not found</h1><a href="/sign-up">Return to Plain</a></main>} />
    </Routes>
  );
}