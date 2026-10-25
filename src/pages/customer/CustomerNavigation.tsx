import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.tsx";

export function CustomerNavigation() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate("/sign-in", { replace: true });
  }

  return (
    <header className="site-header">
      <Link className="brand" to="/customer/services">Plain</Link>
      <nav aria-label="Customer navigation">
        <NavLink to="/customer/services">Services</NavLink>
        <NavLink to="/customer/requests">My requests</NavLink>
        <NavLink to="/customer/business">My business</NavLink>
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
