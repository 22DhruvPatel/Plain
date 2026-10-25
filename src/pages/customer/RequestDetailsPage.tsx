import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.tsx";
import { getCustomerBusiness } from "../../lib/service-requests/createRequest.ts";
import { getSupabaseClient } from "../../lib/supabase/client.ts";
import { CustomerNavigation } from "./CustomerNavigation.tsx";

interface ServiceDetails {
  name: string;
  customer_description: string;
  fixed_price_cad_cents: number;
}

interface RequestDetails {
  id: string;
  need_summary: string;
  urgency: string;
  status: string;
  preferred_time_at: string | null;
  created_at: string;
  service_catalog: ServiceDetails | ServiceDetails[] | null;
}

interface StatusHistoryItem {
  id: string;
  previous_status: string | null;
  new_status: string;
  changed_at: string;
}

function formatDate(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(value));
}

function serviceDetails(
  service: RequestDetails["service_catalog"],
): ServiceDetails | null {
  if (Array.isArray(service)) return service[0] ?? null;
  return service;
}

export default function RequestDetailsPage() {
  const { requestId } = useParams();
  const { profile } = useAuth();
  const [request, setRequest] = useState<RequestDetails | null>(null);
  const [history, setHistory] = useState<StatusHistoryItem[]>([]);
  const [timeZone, setTimeZone] = useState("UTC");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const service = request ? serviceDetails(request.service_catalog) : null;

  useEffect(() => {
    let active = true;
    async function loadDetails() {
      if (!requestId || !profile?.business_id) {
        setError("This request is unavailable.");
        setLoading(false);
        return;
      }
      try {
        const client = getSupabaseClient();
        const [requestResult, historyResult, business] = await Promise.all([
          client.from("service_requests")
            .select("id, need_summary, urgency, status, preferred_time_at, created_at, service_catalog(name, customer_description, fixed_price_cad_cents)")
            .eq("id", requestId)
            .maybeSingle(),
          client.from("request_status_history")
            .select("id, previous_status, new_status, changed_at")
            .eq("request_id", requestId)
            .order("changed_at"),
          getCustomerBusiness(profile.business_id),
        ]);
        if (requestResult.error) throw requestResult.error;
        if (historyResult.error) throw historyResult.error;
        if (!requestResult.data) {
          if (active) setError("This request is unavailable.");
          return;
        }
        if (active) {
          setRequest(requestResult.data as RequestDetails);
          setHistory((historyResult.data ?? []) as StatusHistoryItem[]);
          setTimeZone(business.time_zone);
        }
      } catch (cause) {
        console.error("Failed to load customer request details.", cause);
        if (active) setError("We could not load this request. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadDetails();
    return () => {
      active = false;
    };
  }, [profile?.business_id, requestId]);

  return (
    <div className="customer-layout">
      <CustomerNavigation />
      <main className="content-page narrow-content">
        <p className="eyebrow"><Link to="/customer/requests">My requests</Link> / Request details</p>
        {loading && <p role="status">Loading request...</p>}
        {error && <section className="empty-state"><h1>Request unavailable</h1><p>{error}</p></section>}
        {request && (
          <>
            <p className="eyebrow">{service?.name ?? "Service request"}</p>
            <h1>{request.status}</h1>
            <p>{request.need_summary}</p>
            <dl className="detail-list">
              <dt>Urgency</dt><dd>{request.urgency}</dd>
              <dt>Submitted</dt><dd>{formatDate(request.created_at, timeZone)}</dd>
              <dt>Preferred time</dt>
              <dd>{request.preferred_time_at
                ? formatDate(request.preferred_time_at, timeZone)
                : "No preference"}</dd>
              {service && (
                <>
                  <dt>Service</dt><dd>{service.customer_description}</dd>
                  <dt>Fixed price</dt><dd>${(service.fixed_price_cad_cents / 100).toFixed(2)} CAD</dd>
                </>
              )}
            </dl>
            <h2>Status history</h2>
            {history.length === 0
              ? <p>Status history is not available.</p>
              : <ol className="history-list">
                {history.map((item) => (
                  <li key={item.id}>
                    <strong>{item.new_status}</strong>
                    <time dateTime={item.changed_at}>{formatDate(item.changed_at, timeZone)}</time>
                  </li>
                ))}
              </ol>}
          </>
        )}
      </main>
    </div>
  );
}
