import type { ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.tsx";

export function RoleRoute({
  allowedRole,
  children,
}: {
  allowedRole: "Customer" | "Technician" | "Administrator";
  children: ReactNode;
}) {
  const { user, profile, loading, error } = useAuth();
  if (loading) return <p role="status">Loading account…</p>;
  if (!user) return <Navigate to="/sign-in" replace />;
  if (error) return <main><h1>Account unavailable</h1><p>{error}</p></main>;
  if (!profile) {
    return (
      <main className="empty-state">
        <h1>Finish setting up your account</h1>
        <p>Your account does not have a completed profile yet.</p>
        <Link to="/sign-up">Continue business setup</Link>
      </main>
    );
  }
  if (profile.role_name !== allowedRole) return <Navigate to="/sign-in" replace />;
  return children;
}
