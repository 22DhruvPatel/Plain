// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminRequestQueue } from "../../src/components/service-requests/AdminRequestQueue.tsx";
import type {
  AdminAuditEventsResponse,
  AdminRequestQueueResponse,
} from "../../src/lib/service-requests/listAdminRequests.ts";

const { listAdminRequests, listAdminAuditEvents } = vi.hoisted(() => ({
  listAdminRequests: vi.fn(),
  listAdminAuditEvents: vi.fn(),
}));

vi.mock("../../src/lib/service-requests/listAdminRequests.ts", () => ({
  listAdminRequests,
  listAdminAuditEvents,
}));

function queueResponse(
  overrides: Partial<AdminRequestQueueResponse> = {},
): AdminRequestQueueResponse {
  return {
    requests: [],
    total_count: 0,
    page: 0,
    page_size: 10,
    awaiting_assignment_alert_threshold_minutes: 15,
    aged_awaiting_count: 0,
    audit_event: {
      id: "audit-event",
      action: "view_request_queue",
      created_at: "2026-10-25T12:00:00.000Z",
    },
    ...overrides,
  };
}

function auditResponse(
  overrides: Partial<AdminAuditEventsResponse> = {},
): AdminAuditEventsResponse {
  return {
    events: [],
    total_count: 0,
    page: 0,
    page_size: 10,
    audit_event_id: "audit-event",
    ...overrides,
  };
}

const awaitingRequest: AdminRequestQueueResponse["requests"][number] = {
  id: "request-awaiting",
  status: "Awaiting assignment",
  urgency: "Normal",
  created_at: "2026-10-25T11:00:00.000Z",
  awaiting_since: "2026-10-25T11:00:00.000Z",
  aged_awaiting: true,
  business_name: "Synthetic Business",
  service_name: "Account and Password Recovery",
  technician_name: null,
  assignment_audit: null,
  status_history: [],
};

beforeEach(() => {
  listAdminRequests.mockReset();
  listAdminAuditEvents.mockReset().mockResolvedValue(auditResponse());
});
afterEach(cleanup);

describe("Administrator request queue", () => {
  it("shows an explicit loading state", () => {
    listAdminRequests.mockReturnValue(new Promise(() => {}));
    render(<AdminRequestQueue />);

    expect(screen.getAllByRole("status").some((status) =>
      status.textContent?.match(/loading request queue/i),
    )).toBe(true);
  });

  it("shows an empty state when the queue has no requests", async () => {
    listAdminRequests.mockResolvedValue(queueResponse());
    render(<AdminRequestQueue />);

    expect(await screen.findByRole("heading", { name: /no requests to review/i })).toBeInTheDocument();
  });

  it("shows a recoverable error and retries the request", async () => {
    listAdminRequests
      .mockRejectedValueOnce(new Error("database detail"))
      .mockResolvedValueOnce(queueResponse());
    render(<AdminRequestQueue />);

    expect(await screen.findByRole("alert")).toHaveTextContent(/could not load the request queue/i);
    expect(screen.getByRole("alert")).not.toHaveTextContent(/database detail/i);
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));

    await waitFor(() => expect(listAdminRequests).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("heading", { name: /no requests to review/i })).toBeInTheDocument();
  });

  it("paginates requests through the read-only queue operation", async () => {
    listAdminRequests
      .mockResolvedValueOnce(queueResponse({
        requests: [awaitingRequest],
        total_count: 11,
      }))
      .mockResolvedValueOnce(queueResponse({ page: 1, total_count: 11, requests: [awaitingRequest] }));
    render(<AdminRequestQueue />);

    expect(await screen.findByText("Synthetic Business")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /next/i }));

    await waitFor(() => expect(listAdminRequests).toHaveBeenLastCalledWith(1, 10));
    expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
  });

  it("highlights aged unmatched requests and exposes no assignment controls", async () => {
    listAdminRequests.mockResolvedValue(queueResponse({
      requests: [awaitingRequest],
      total_count: 1,
      aged_awaiting_count: 1,
    }));
    render(<AdminRequestQueue />);

    expect(await screen.findAllByText(/awaiting assignment longer than 15 minutes/i)).toHaveLength(2);
    expect(screen.getByText(/no eligible technician/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /assign|reassign/i })).not.toBeInTheDocument();
  });

  it("shows the paginated Administrator audit trail", async () => {
    listAdminRequests.mockResolvedValue(queueResponse());
    listAdminAuditEvents.mockResolvedValue(auditResponse({
      events: [{
        id: "event-1",
        action: "view_request_queue",
        target_type: "service_request_queue",
        target_id: null,
        safe_metadata: { page: 0 },
        created_at: "2026-10-25T12:00:00.000Z",
      }],
      total_count: 1,
    }));
    render(<AdminRequestQueue />);

    expect(await screen.findByText("view request queue")).toBeInTheDocument();
  });
});
