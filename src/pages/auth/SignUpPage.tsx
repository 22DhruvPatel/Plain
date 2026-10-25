import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.tsx";
import type {
  BusinessType,
  CustomerSignUpInput,
} from "../../lib/auth/signUpCustomer.ts";

type SignUpFormValues = CustomerSignUpInput;

interface SignUpFormProps {
  onSubmit: (values: SignUpFormValues) => Promise<void>;
  credentialsRequired?: boolean;
  busy?: boolean;
  notice?: string | null;
}

export function SignUpForm({
  onSubmit,
  credentialsRequired = true,
  busy = false,
  notice,
}: SignUpFormProps) {
  const [displayName, setDisplayName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState<BusinessType | "">("");
  const [timeZone, setTimeZone] = useState("America/Toronto");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError(null);
    setSubmitError(null);

    if (!displayName.trim() || !businessName.trim() || !businessType || !timeZone.trim()) {
      setValidationError("Complete the required fields to continue.");
      return;
    }
    if (credentialsRequired && (!email.trim() || password.length < 8)) {
      setValidationError("Enter a valid email and a password with at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        displayName: displayName.trim(),
        businessName: businessName.trim(),
        businessType,
        timeZone: timeZone.trim(),
        email: email.trim(),
        password,
      });
    } catch (cause) {
      console.error("Customer signup form submission failed.", cause);
      setSubmitError("We could not create your account. Please review your details and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form aria-label="Create your business account" noValidate onSubmit={handleSubmit}>
      {notice && <p role="status" className="form-notice">{notice}</p>}
      {validationError && <p role="alert" className="form-error">{validationError}</p>}
      {submitError && <p role="alert" className="form-error">{submitError}</p>}

      <label htmlFor="signup-display-name">Your name</label>
      <input
        id="signup-display-name"
        name="displayName"
        autoComplete="name"
        required
        value={displayName}
        onChange={(event) => setDisplayName(event.currentTarget.value)}
      />
      <label htmlFor="signup-business-name">Business name</label>
      <input
        id="signup-business-name"
        name="businessName"
        autoComplete="organization"
        required
        value={businessName}
        onChange={(event) => setBusinessName(event.currentTarget.value)}
      />
      <label htmlFor="signup-business-type">Business type</label>
      <select
        id="signup-business-type"
        name="businessType"
        required
        value={businessType}
        onChange={(event) => setBusinessType(event.currentTarget.value as BusinessType | "")}
      >
        <option value="">Choose business type</option>
        <option value="clinic">Clinic</option>
        <option value="law_firm">Law firm</option>
        <option value="tax_clinic">Tax clinic</option>
        <option value="other_small_office">Other small office</option>
      </select>
      <label htmlFor="signup-time-zone">Business time zone</label>
      <input
        id="signup-time-zone"
        name="timeZone"
        autoComplete="off"
        required
        value={timeZone}
        onChange={(event) => setTimeZone(event.currentTarget.value)}
      />

      {credentialsRequired && (
        <>
          <label htmlFor="signup-email">Email</label>
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
          />
          <label htmlFor="signup-password">Password</label>
          <input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
          />
        </>
      )}

      <button type="submit" disabled={busy || submitting}>
        {busy || submitting
          ? "Saving..."
          : credentialsRequired
            ? "Create customer account"
            : "Save business profile"}
      </button>
      {credentialsRequired && <p className="field-help">Plain creates a Customer account for this business.</p>}
    </form>
  );
}

export default function SignUpPage() {
  const { user, profile, loading, signUpCustomer, completeCustomerBusiness } = useAuth();
  const navigate = useNavigate();
  const [notice, setNotice] = useState<string | null>(null);

  if (loading) return <p role="status">Loading account…</p>;
  if (profile?.role_name === "Customer") return <Navigate to="/customer/services" replace />;
  if (user && profile) return <Navigate to="/sign-in" replace />;

  async function handleSubmit(values: SignUpFormValues) {
    setNotice(null);
    if (user) {
      await completeCustomerBusiness(values);
      navigate("/customer/services", { replace: true });
      return;
    }

    const confirmationRequired = await signUpCustomer(values);
    if (confirmationRequired) {
      setNotice("Check your email to confirm your account, then return here to finish the business profile.");
      return;
    }
    navigate("/customer/services", { replace: true });
  }

  return (
    <main className="auth-page">
      <p className="eyebrow">Plain · Customer account</p>
      <h1>{user ? "Finish your business profile" : "Create your business account"}</h1>
      {user && (
        <p>Your account is confirmed. Add your business details to finish setup.</p>
      )}
      <SignUpForm
        onSubmit={handleSubmit}
        credentialsRequired={!user}
        busy={loading}
        notice={notice}
      />
      {!user && <p className="auth-switch">Already have an account? <Link to="/sign-in">Sign in</Link></p>}
    </main>
  );
}
