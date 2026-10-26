import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { RequestStatusHistory, type RequestStatusHistoryEntry } from "../../components/service-requests/RequestStatusHistory.tsx";
import {
  updateRequestStatus,
  type RequestStatusAction,
} from "../../lib/service-requests/updateRequestStatus.ts";
import { getSupabaseClient } from "../../lib/supabase/client.ts";
import { TechnicianNavigation } from "./TechnicianNavigation.tsx";

interface TechnicianRequestDetails {
  id: string;
  need_summary: string;
  urgency: string;
  status: string;
  preferred_time_at: string | null;
  created_at: string;
  service_catalog: { name: string; customer_description: string } | { name: string; customer_description: string }[] | null;
  businesses: { name: string; time_zone: string } | { name: string; time_zone: string }[] | null;
}

function firstRelation<T>(relation: T | T[] | null): T | null {
  return Array.isArray(relation) ? relation[0] ?? null : relation;
}

function formatDate(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(value));
}

export default function RequestDetailsPage() {
  const { requestId } = useParams();
  const [request, setRequest] = useState<TechnicianRequestDetails | null>(null);
  const [history, setHistory] = useState<RequestStatusHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const business = request ? firstRelation(request.businesses) : null;
  const service = request ? firstRelation(request.service_catalog) : null;

  const loadDetails = useCallback(async () => {
    if (!requestId) {
      setError("This request is unavailable.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const client = getSupabaseClient();
      const [requestResult, historyResult] = await Promise.all([
        client.from("service_requests")
          .select("id, need_summary, urgency, status, preferred_time_at, created_at, service_catalog(name, customer_description), businesses(name, time_zone)")
          .eq("id", requestId)
          .maybeSingle(),
        client.from("request_status_history")
          .select("id, previous_status, new_status, actor_type, changed_at")
          .eq("request_id", requestId)
          .order("changed_at"),
      ]);
      if (requestResult.error) throw requestResult.error;
      if (historyResult.error) throw historyResult.error;
      if (!requestResult.data) {
        setRequest(null);
        setHistory([]);
        setError("This request is unavailable.");
        return;
      }

      setRequest(requestResult.data as TechnicianRequestDetails);
      setHistory((historyResult.data ?? []) as RequestStatusHistoryEntry[]);
    } catch (cause) {
      console.error("Failed to load Technician request details.", cause);
      setError("We could not load this request. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  async function handleStatusAction(targetStatus: RequestStatusAction) {
    if (!requestId) return;
    setUpdating(true);
    setActionError(null);
    try {
      await updateRequestStatus(requestId, targetStatus);
      await loadDetails();
    } catch (cause) {
      console.error("Technician request status update failed.", cause);
      setActionError(cause instanceof Error
        ? cause.message
        : "Unable to update the request status.");
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="customer-layout">
      <TechnicianNavigation />
      <main className="content-page narrow-content">
        <p className="eyebrow"><Link to="/technician/requests">My assigned requests</Link> / Request details</p>
        {loading && <p role="status">Loading request...</p>}
        {error && <section className="empty-state"><h1>Request unavailable</h1><p>{error}</p></section>}
        {!loading && request && (
          <>
            <p className="eyebrow">{service?.name ?? "Service request"}</p>
            <h1>{request.status}</h1>
            <p>{request.need_summary}</p>
            <dl className="detail-list">
              <dt>Business</dt><dd>{business?.name ?? "Business"}</dd>
              <dt>Urgency</dt><dd>{request.urgency}</dd>
              <dt>Assigned request created</dt>
              <dd>{formatDate(request.created_at, business?.time_zone ?? "UTC")}</dd>
              <dt>Preferred time</dt>
              <dd>{request.preferred_time_at
                ? formatDate(request.preferred_time_at, business?.time_zone ?? "UTC")
                : "No preference"}</dd>
              {service && <><dt>Service details</dt><dd>{service.customer_description}</dd></>}
            </dl>
            {actionError && <p role="alert" className="form-error">{actionError}</p>}
            {request.status === "Assigned" && (
              <button
                type="button"
                disabled={updating}
                onClick={() => void handleStatusAction("In progress")}
              >
                {updating ? "Updating..." : "Start work"}
              </button>
            )}
            {request.status === "In progress" && (
              <button
                type="button"
                disabled={updating}
                onClick={() => void handleStatusAction("Completed")}
              >
                {updating ? "Updating..." : "Mark complete"}
              </button>
            )}
            <h2>Status history</h2>
            <RequestStatusHistory
              entries={history}
              timeZone={business?.time_zone ?? "UTC"}
            />
          </>
        )}
      </main>
    </div>
  );
}
