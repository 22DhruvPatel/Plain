import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.tsx";
import SignUpPage from "./SignUpPage.tsx";

function SignInPage() {
  const { user, profile, loading, signInWithPassword, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  if (loading) return <p role="status">Loading account...</p>;
  if (user && !profile) return <Navigate to="/sign-up" replace />;
  if (profile?.role_name === "Customer") return <Navigate to="/customer/services" replace />;
  if (profile?.role_name === "Technician") return <Navigate to="/technician/requests" replace />;
  if (profile?.role_name === "Administrator") return <Navigate to="/admin/requests" replace />;
  if (user && profile) return <p role="status">This account does not have access to the Customer workspace.</p>;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signInWithPassword(email.trim(), password);
    } catch (cause) {
      console.error("Customer sign-in failed.", cause);
      setError("Unable to sign in with those details. Check your email and password.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setError(null);
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (cause) {
      console.error("Google sign-in could not be started.", cause);
      setError("Unable to start Google sign-in. Please try again.");
      setGoogleSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <p className="eyebrow">Plain account</p>
      <h1>Sign in</h1>
      <form aria-label="Sign in" noValidate onSubmit={handleSubmit}>
        {error && <p role="alert" className="form-error">{error}</p>}
        <label htmlFor="signin-email">Email</label>
        <input id="signin-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.currentTarget.value)} />
        <label htmlFor="signin-password">Password</label>
        <input id="signin-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.currentTarget.value)} />
        <button type="submit" disabled={submitting}>        {submitting ? "Signing in..." : "Sign in"}</button>
      </form>
      <button type="button" className="button-secondary google-sign-in" disabled={googleSubmitting} onClick={() => void handleGoogleSignIn()}>
        {googleSubmitting ? "Opening Google..." : "Continue with Google"}
      </button>
      <p className="auth-switch">New to Plain? <Link to="/sign-up">Create a Customer account</Link></p>
    </main>
  );
}

function AuthCallback() {
  const { user, profile, loading } = useAuth();
  if (loading) return <p role="status">Completing sign in...</p>;
  if (!user) return <Navigate to="/sign-in" replace />;
  if (!profile) return <Navigate to="/sign-up" replace />;
  return (
    <Navigate
      to={
        profile.role_name === "Customer"
          ? "/customer/services"
          : profile.role_name === "Technician"
            ? "/technician/requests"
            : "/admin/requests"
      }
      replace
    />
  );
}

export function AuthRoutes() {
  const { pathname } = useLocation();
  if (pathname === "/sign-up") return <SignUpPage />;
  if (pathname === "/auth/callback") return <AuthCallback />;
  return <SignInPage />;
}
