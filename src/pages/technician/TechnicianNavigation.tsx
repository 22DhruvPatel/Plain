import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.tsx";

export function TechnicianNavigation() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate("/sign-in", { replace: true });
  }

  return (
    <header className="site-header">
      <Link className="brand" to="/technician/requests">Plain</Link>
      <nav aria-label="Technician navigation">
        <NavLink to="/technician/requests">My assigned requests</NavLink>
      </nav>
      <div className="account-actions">
        <span>{profile?.display_name}</span>
        <button className="button-secondary" type="button" onClick={() => void handleSignOut()}>
          Sign out
        </button>
      </div>
    </header>
  );
}
