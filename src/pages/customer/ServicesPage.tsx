import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.tsx";
import {
  formatCadPrice,
  listServiceOfferings,
  type ServiceOffering,
} from "../../lib/service-catalog/listServiceOfferings.ts";
import { CustomerNavigation } from "./CustomerNavigation.tsx";

export default function ServicesPage() {
  const { error: authError } = useAuth();
  const navigate = useNavigate();
  const [offerings, setOfferings] = useState<ServiceOffering[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listServiceOfferings().then((items) => {
      if (active) setOfferings(items);
    }).catch((cause: unknown) => {
      console.error("Failed to load the service catalog.", cause);
      if (active) setError("We could not load services. Please try again.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="customer-layout">
      <CustomerNavigation />
      <main className="content-page">
        <p className="eyebrow">Fixed-scope support</p>
        <h1>Services</h1>
        <p>Choose a service to create a request. Prices are fixed in Canadian dollars before tax; payment is not collected here.</p>
        {authError && <p role="alert">{authError}</p>}
        {loading && <p role="status">Loading services…</p>}
        {error && <p role="alert" className="form-error">{error}</p>}
        {!loading && !error && offerings.length === 0 && <p>No services are available right now.</p>}
        <div className="service-grid">
          {offerings.map((offering) => (
            <article className="service-card" key={offering.id}>
              <h2>{offering.name}</h2>
              <p>{offering.customer_description}</p>
              <p className="service-price">{formatCadPrice(offering.fixed_price_cad_cents)}</p>
              <button type="button" onClick={() => navigate(`/customer/requests/new?service=${encodeURIComponent(offering.id)}`)}>
                Request this service
              </button>
            </article>
          ))}
        </div>
        <p><Link to="/customer/requests">View your submitted requests</Link></p>
      </main>
    </div>
  );
}
