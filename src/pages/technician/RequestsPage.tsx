import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getSupabaseClient } from "../../lib/supabase/client.ts";
import { TechnicianNavigation } from "./TechnicianNavigation.tsx";

const PAGE_SIZE = 10;

interface TechnicianRequestSummary {
  id: string;
  status: string;
  urgency: string;
  created_at: string;
  service_catalog: { name: string } | { name: string }[] | null;
  businesses: { name: string } | { name: string }[] | null;
}

function relatedName(
  relation: TechnicianRequestSummary["service_catalog"] | TechnicianRequestSummary["businesses"],
  fallback: string,
): string {
  if (Array.isArray(relation)) return relation[0]?.name ?? fallback;
  return relation?.name ?? fallback;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function RequestsPage() {
  const [requests, setRequests] = useState<TechnicianRequestSummary[]>([]);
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
        .select("id, status, urgency, created_at, service_catalog(name), businesses(name)", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      if (queryError) throw queryError;
      setRequests((data ?? []) as TechnicianRequestSummary[]);
      setCount(total ?? 0);
    } catch (cause) {
      console.error("Failed to load Technician requests.", cause);
      setError("We could not load your assigned requests. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  return (
    <div className="customer-layout">
      <TechnicianNavigation />
      <main className="content-page">
        <p className="eyebrow">Technician workspace</p>
        <h1>My assigned requests</h1>
        <p>Only requests currently assigned to your Technician account appear here.</p>
        {loading && <p role="status">Loading assigned requests...</p>}
        {error && <p role="alert" className="form-error">{error}</p>}
        {!loading && !error && requests.length === 0 && (
          <section className="empty-state">
            <h2>No assigned requests</h2>
            <p>New assignments will appear here.</p>
          </section>
        )}
        {!loading && !error && requests.length > 0 && (
          <>
            <ul className="request-list">
              {requests.map((request) => (
                <li key={request.id}>
                  <Link to={`/technician/requests/${request.id}`}>
                    <span className="request-list-title">
                      {relatedName(request.service_catalog, "Service request")}
                    </span>
                    <span>
                      {relatedName(request.businesses, "Business")} · {request.status} ·{" "}
                      {request.urgency} · {formatDate(request.created_at)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="pagination" aria-label="Assigned request pages">
              <button
                type="button"
                className="button-secondary"
                disabled={page === 0 || loading}
                onClick={() => setPage((current) => current - 1)}
              >
                Previous
              </button>
              <span>Page {page + 1} of {Math.max(1, Math.ceil(count / PAGE_SIZE))}</span>
              <button
                type="button"
                className="button-secondary"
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
