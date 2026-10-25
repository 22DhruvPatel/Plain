import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.tsx";
import {
  getCustomerBusiness,
  type CustomerBusiness,
} from "../../lib/service-requests/createRequest.ts";
import { CustomerNavigation } from "./CustomerNavigation.tsx";

const businessTypeLabels: Record<string, string> = {
  clinic: "Clinic",
  law_firm: "Law firm",
  tax_clinic: "Tax clinic",
  other_small_office: "Other small office",
};

export default function BusinessPage() {
  const { profile } = useAuth();
  const [business, setBusiness] = useState<CustomerBusiness | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!profile?.business_id) {
      setError("Your business profile is unavailable.");
      setLoading(false);
      return () => { active = false; };
    }

    getCustomerBusiness(profile.business_id).then((details) => {
      if (active) setBusiness(details);
    }).catch((cause: unknown) => {
      console.error("Failed to load customer business details.", cause);
      if (active) setError("We could not load your business details.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [profile?.business_id]);

  return (
    <div className="customer-layout">
      <CustomerNavigation />
      <main className="content-page narrow-content">
        <p className="eyebrow">Customer workspace</p>
        <h1>My business</h1>
        {loading && <p role="status">Loading business details...</p>}
        {error && <p role="alert" className="form-error">{error}</p>}
        {business && (
          <dl className="detail-list">
            <dt>Business name</dt><dd>{business.name}</dd>
            <dt>Business type</dt><dd>{businessTypeLabels[business.business_type] ?? "Small office"}</dd>
            <dt>Time zone</dt><dd>{business.time_zone}</dd>
          </dl>
        )}
      </main>
    </div>
  );
}
