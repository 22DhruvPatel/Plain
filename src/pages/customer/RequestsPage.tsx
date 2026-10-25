import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getSupabaseClient } from "../../lib/supabase/client.ts";
import { CustomerNavigation } from "./CustomerNavigation.tsx";

const PAGE_SIZE = 10;

interface RequestSummary {
  id: string;
  status: string;
  urgency: string;
  created_at: string;
  service_catalog: { name: string } | { name: string }[] | null;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function RequestsPage() {
  const [requests, setRequests] = useState<RequestSummary[]>([]);
  const [page, setPage] = useState(0);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: queryError, count: total } = await getSupabaseClient()
        .from("service_requests")
        .select("id, status, urgency, created_at, service_catalog(name)", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      if (queryError) throw queryError;
      setRequests((data ?? []) as RequestSummary[]);
      setCount(total ?? 0);
    } catch (cause) {
      console.error("Failed to load customer requests.", cause);
      setError("We could not load your requests. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  return (
    <div className="customer-layout">
      <CustomerNavigation />
      <main className="content-page">
        <p className="eyebrow">Customer workspace</p>
        <h1>My requests</h1>
        <p>Requests for your business only.</p>
        <p><Link className="button-link" to="/customer/requests/new">Create a request</Link></p>
        {loading && <p role="status">Loading requests...</p>}
        {error && <p role="alert" className="form-error">{error}</p>}
        {!loading && !error && requests.length === 0 && (
          <section className="empty-state">
            <h2>No requests yet</h2>
            <p>Choose a service to submit your first request.</p>
          </section>
        )}
        {!loading && requests.length > 0 && (
          <>
            <ul className="request-list">
              {requests.map((request) => (
                <li key={request.id}>
                  <Link to={`/customer/requests/${request.id}`}>
                    <span className="request-list-title">{serviceName(request.service_catalog)}</span>
                    <span>{request.status} · {request.urgency} · {formatDate(request.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="pagination" aria-label="Request pages">
              <button type="button" disabled={page === 0 || loading} onClick={() => setPage((current) => current - 1)}>
                Previous
              </button>
              <span>Page {page + 1} of {Math.max(1, Math.ceil(count / PAGE_SIZE))}</span>
              <button
                type="button"
                disabled={loading || (page + 1) * PAGE_SIZE >= count}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function serviceName(service: RequestSummary["service_catalog"]): string {
  if (Array.isArray(service)) return service[0]?.name ?? "Service request";
  return service?.name ?? "Service request";
}
