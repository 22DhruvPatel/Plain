import { useCallback, useEffect, useState } from "react";
import {
  listAdminAuditEvents,
  listAdminRequests,
  type AdminAuditEventsResponse,
  type AdminRequestQueueResponse,
} from "../../lib/service-requests/listAdminRequests.ts";

const PAGE_SIZE = 10;

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function AdminRequestQueue() {
  const [page, setPage] = useState(0);
  const [queue, setQueue] = useState<AdminRequestQueueResponse | null>(null);
  const [auditEvents, setAuditEvents] = useState<AdminAuditEventsResponse | null>(null);
  const [auditPage, setAuditPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [auditLoading, setAuditLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);

  const loadQueue = useCallback(async (requestedPage: number) => {
    setLoading(true);
    setError(null);
    try {
      setQueue(await listAdminRequests(requestedPage, PAGE_SIZE));
    } catch (cause) {
      console.error("Failed to load the Administrator request queue.", cause);
      setError("We could not load the request queue. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAuditEvents = useCallback(async (requestedPage: number) => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      setAuditEvents(await listAdminAuditEvents(requestedPage, PAGE_SIZE));
    } catch (cause) {
      console.error("Failed to load Administrator audit events.", cause);
      setAuditError("We could not load audit events. Please try again.");
    } finally {
      setAuditLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue(page);
  }, [loadQueue, page]);

  useEffect(() => {
    void loadAuditEvents(auditPage);
  }, [auditPage, loadAuditEvents]);

  return (
    <section className="admin-request-queue" aria-labelledby="queue-heading">
      <div className="queue-heading">
        <div>
          <h2 id="queue-heading">All service requests</h2>
          <p>Read-only operational queue and assignment audit.</p>
        </div>
        {queue && (
          <p className="queue-alert-count" role="status">
            {queue.aged_awaiting_count} awaiting assignment longer than{" "}
            {queue.awaiting_assignment_alert_threshold_minutes} minutes
          </p>
        )}
      </div>

      {loading && <p role="status">Loading request queue...</p>}
      {error && (
        <div role="alert" className="form-error">
          <p>{error}</p>
          <button type="button" className="button-secondary" onClick={() => void loadQueue(page)}>
            Try again
          </button>
        </div>
      )}
      {!loading && !error && queue?.requests.length === 0 && (
        <section className="empty-state">
          <h3>No requests to review</h3>
          <p>New Customer requests will appear here.</p>
        </section>
      )}
      {!loading && !error && queue && queue.requests.length > 0 && (
        <>
          <ul className="admin-request-list">
            {queue.requests.map((request) => (
              <li key={request.id}>
                <article className="admin-request-card">
                  <div className="admin-request-heading">
                    <div>
                      <h3>{request.business_name}</h3>
                      <p>{request.service_name}</p>
                    </div>
                    <span className="request-status">{request.status}</span>
                  </div>
                  <dl className="admin-request-details">
                    <dt>Urgency</dt>
                    <dd>{request.urgency}</dd>
                    <dt>Created</dt>
                    <dd><time dateTime={request.created_at}>{formatDate(request.created_at)}</time></dd>
                    {request.technician_name && (
                      <>
                        <dt>Assigned Technician</dt>
                        <dd>{request.technician_name}</dd>
                      </>
                    )}
                  </dl>
                  {request.status === "Awaiting assignment" && (
                    <div className={request.aged_awaiting ? "form-error" : "form-notice"}>
                      <p>No eligible Technician is currently available.</p>
                      {request.aged_awaiting ? (
                        <p>
                          Awaiting assignment longer than{" "}
                          {queue.awaiting_assignment_alert_threshold_minutes} minutes.
                        </p>
                      ) : (
                        <p>
                          Alert after{" "}
                          {queue.awaiting_assignment_alert_threshold_minutes} minutes.
                        </p>
                      )}
                      {request.awaiting_since && (
                        <p>
                          Waiting since{" "}
                          <time dateTime={request.awaiting_since}>{formatDate(request.awaiting_since)}</time>
                        </p>
                      )}
                    </div>
                  )}
                  {request.assignment_audit && (
                    <details className="assignment-audit">
                      <summary>Assignment decision audit</summary>
                      <p>
                        {request.assignment_audit.rule_version} selected this Technician with{" "}
                        {request.assignment_audit.selected_open_request_count} open requests.
                      </p>
                      <ul>
                        {request.assignment_audit.candidate_open_request_counts.map((candidate) => (
                          <li key={candidate.technician_id}>
                            Technician {candidate.technician_id}: {candidate.open_requests} open requests
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <details className="assignment-audit">
                    <summary>Status history</summary>
                    <ol>
                      {request.status_history.map((entry, index) => (
                        <li key={`${entry.changed_at}-${index}`}>
                          {entry.previous_status ? `${entry.previous_status} → ` : ""}
                          {entry.new_status} · {entry.actor_type} · {formatDate(entry.changed_at)}
                        </li>
                      ))}
                    </ol>
                  </details>
                </article>
              </li>
            ))}
          </ul>
          <div className="pagination" aria-label="Request queue pages">
            <button
              type="button"
              className="button-secondary"
              disabled={page === 0 || loading}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </button>
            <span>
              Page {page + 1} of {Math.max(1, Math.ceil(queue.total_count / PAGE_SIZE))}
            </span>
            <button
              type="button"
              className="button-secondary"
              disabled={loading || (page + 1) * PAGE_SIZE >= queue.total_count}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
      <section className="admin-audit-events" aria-labelledby="audit-events-heading">
        <h2 id="audit-events-heading">Administrator audit events</h2>
        {auditLoading && <p role="status">Loading audit events...</p>}
        {auditError && (
          <div role="alert" className="form-error">
            <p>{auditError}</p>
            <button
              type="button"
              className="button-secondary"
              onClick={() => void loadAuditEvents(auditPage)}
            >
              Retry audit events
            </button>
          </div>
        )}
        {!auditLoading && !auditError && auditEvents?.events.length === 0 && (
          <p>No audit events recorded.</p>
        )}
        {!auditLoading && !auditError && auditEvents && auditEvents.events.length > 0 && (
          <>
            <ol className="admin-audit-list">
              {auditEvents.events.map((event) => (
                <li key={event.id}>
                  <span>{event.action.replaceAll("_", " ")}</span>
                  <span>{event.target_type.replaceAll("_", " ")}</span>
                  <time dateTime={event.created_at}>{formatDate(event.created_at)}</time>
                </li>
              ))}
            </ol>
            <div className="pagination" aria-label="Audit event pages">
              <button
                type="button"
                className="button-secondary"
                disabled={auditPage === 0 || auditLoading}
                onClick={() => setAuditPage((current) => current - 1)}
              >
                Previous
              </button>
              <span>
                Page {auditPage + 1} of {Math.max(1, Math.ceil(auditEvents.total_count / PAGE_SIZE))}
              </span>
              <button
                type="button"
                className="button-secondary"
                disabled={auditLoading || (auditPage + 1) * PAGE_SIZE >= auditEvents.total_count}
                onClick={() => setAuditPage((current) => current + 1)}
              >
                Next
              </button>
            </div>
          </>
        )}
      </section>
    </section>
  );
}
