import { getSupabaseClient } from "../supabase/client.ts";

export interface AdminRequestQueueItem {
  id: string;
  status: string;
  urgency: string;
  created_at: string;
  awaiting_since: string | null;
  aged_awaiting: boolean;
  business_name: string;
  service_name: string;
  technician_name: string | null;
  assignment_audit: {
    assigned_at: string;
    rule_version: string;
    candidate_open_request_counts: Array<{
      technician_id: string;
      open_requests: number;
    }>;
    selected_open_request_count: number;
  } | null;
  status_history: Array<{
    previous_status: string | null;
    new_status: string;
    actor_type: "user" | "system";
    changed_at: string;
  }>;
}

export interface AdminRequestQueueResponse {
  requests: AdminRequestQueueItem[];
  total_count: number;
  page: number;
  page_size: number;
  awaiting_assignment_alert_threshold_minutes: number;
  aged_awaiting_count: number;
  audit_event: {
    id: string;
    action: string;
    created_at: string;
  };
}

export interface AdminAuditEvent {
  id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  safe_metadata: Record<string, unknown>;
  created_at: string;
}

export interface AdminAuditEventsResponse {
  events: AdminAuditEvent[];
  total_count: number;
  page: number;
  page_size: number;
  audit_event_id: string;
}

function isQueueResponse(value: unknown): value is AdminRequestQueueResponse {
  if (typeof value !== "object" || value === null) return false;
  const response = value as Partial<AdminRequestQueueResponse>;
  return Array.isArray(response.requests)
    && typeof response.total_count === "number"
    && typeof response.page === "number"
    && typeof response.page_size === "number"
    && typeof response.awaiting_assignment_alert_threshold_minutes === "number"
    && typeof response.aged_awaiting_count === "number"
    && typeof response.audit_event === "object"
    && response.audit_event !== null;
}

function isAuditEventsResponse(value: unknown): value is AdminAuditEventsResponse {
  if (typeof value !== "object" || value === null) return false;
  const response = value as Partial<AdminAuditEventsResponse>;
  return Array.isArray(response.events)
    && typeof response.total_count === "number"
    && typeof response.page === "number"
    && typeof response.page_size === "number"
    && typeof response.audit_event_id === "string";
}

export async function listAdminRequests(
  page: number,
  pageSize: number,
): Promise<AdminRequestQueueResponse> {
  const { data, error } = await getSupabaseClient().rpc("admin_list_service_requests", {
    p_page: page,
    p_page_size: pageSize,
  });
  if (error) throw new Error("Unable to load Administrator requests.", { cause: error });
  if (!isQueueResponse(data)) throw new Error("The Administrator request queue returned an invalid response.");
  return data;
}

export async function listAdminAuditEvents(
  page: number,
  pageSize: number,
): Promise<AdminAuditEventsResponse> {
  const { data, error } = await getSupabaseClient().rpc("admin_list_audit_events", {
    p_page: page,
    p_page_size: pageSize,
  });
  if (error) throw new Error("Unable to load Administrator audit events.", { cause: error });
  if (!isAuditEventsResponse(data)) throw new Error("The Administrator audit trail returned an invalid response.");
  return data;
}
