import { getSupabaseClient } from "../supabase/client.ts";

export type TechnicianRequestStatus = "Assigned" | "In progress" | "Completed";
export type RequestStatusAction = "In progress" | "Completed";

export async function updateRequestStatus(
  requestId: string,
  targetStatus: RequestStatusAction,
): Promise<RequestStatusAction> {
  const { data, error } = await getSupabaseClient().rpc("transition_service_request", {
    p_request_id: requestId,
    p_target_status: targetStatus,
  });

  if (error) {
    if (error.code === "42501") {
      throw new Error("You are not authorized to update this request.", { cause: error });
    }
    if (error.code === "P0001") {
      throw new Error("This request has changed. Refresh it and try again.", { cause: error });
    }
    throw new Error("Unable to update the request status.", { cause: error });
  }

  if (data !== "In progress" && data !== "Completed") {
    throw new Error("The status operation returned an invalid response.");
  }
  return data;
}
