import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.tsx";
import { AdminRequestQueue } from "../../components/service-requests/AdminRequestQueue.tsx";

export default function RequestsPage() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate("/sign-in", { replace: true });
  }

  return (
    <div className="customer-layout">
      <header className="site-header">
        <Link className="brand" to="/admin/requests">Plain</Link>
        <nav aria-label="Administrator navigation">
          <Link to="/admin/requests">Request queue</Link>
        </nav>
        <div className="account-actions">
          <span>{profile?.display_name}</span>
          <button className="button-secondary" type="button" onClick={() => void handleSignOut()}>
            Sign out
          </button>
        </div>
      </header>
      <main className="content-page">
        <p className="eyebrow">Administrator workspace</p>
        <h1>Request queue</h1>
        <p>Review requests, system assignment decisions, and aged unmatched work.</p>
        <AdminRequestQueue />
      </main>
    </div>
  );
}
