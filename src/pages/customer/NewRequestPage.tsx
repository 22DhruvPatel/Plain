import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.tsx";
import { ServiceRequestForm } from "../../components/forms/ServiceRequestForm.tsx";
import {
  getCustomerBusiness,
  type CustomerBusiness,
  createRequest,
} from "../../lib/service-requests/createRequest.ts";
import {
  listServiceOfferings,
  type ServiceOffering,
} from "../../lib/service-catalog/listServiceOfferings.ts";
import { CustomerNavigation } from "./CustomerNavigation.tsx";

export default function NewRequestPage() {
  const { profile } = useAuth();
  const [searchParams] = useSearchParams();
  const [offerings, setOfferings] = useState<ServiceOffering[]>([]);
  const [business, setBusiness] = useState<CustomerBusiness | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadFormData() {
      if (!profile?.business_id) {
        setError("Your customer business profile is unavailable.");
        setLoading(false);
        return;
      }
      try {
        const [availableOfferings, businessDetails] = await Promise.all([
          listServiceOfferings(),
          getCustomerBusiness(profile.business_id),
        ]);
        if (active) {
          setOfferings(availableOfferings);
          setBusiness(businessDetails);
        }
      } catch (cause) {
        console.error("Failed to load request form data.", cause);
        if (active) setError("We could not load the request form. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadFormData();
    return () => {
      active = false;
    };
  }, [profile?.business_id]);

  return (
    <div className="customer-layout">
      <CustomerNavigation />
      <main className="content-page narrow-content">
        <p className="eyebrow"><Link to="/customer/services">Services</Link> / New request</p>
        <h1>Request a service</h1>
        {loading && <p role="status">Loading request form...</p>}
        {error && <p role="alert" className="form-error">{error}</p>}
        {!loading && !error && business && (
          <ServiceRequestForm
            offerings={offerings}
            initialServiceId={searchParams.get("service") ?? ""}
            timeZone={business.time_zone}
            onSubmit={async (input) => { await createRequest(input); }}
          />
        )}
      </main>
    </div>
  );
}
