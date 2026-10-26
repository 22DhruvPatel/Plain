import { RoleRoute } from "../../components/routing/RoleRoute.tsx";
import RequestsPage from "./RequestsPage.tsx";

export function AdminRoutes() {
  return (
    <RoleRoute allowedRole="Administrator">
      <RequestsPage />
    </RoleRoute>
  );
}
