import { getSupabaseClient } from "../supabase/client.ts";

export type RequestUrgency = "Low" | "Normal" | "Urgent";

export interface CreateRequestInput {
  serviceId: string;
  needSummary: string;
  urgency: RequestUrgency;
  preferredLocalTime: string | null;
}

export async function createRequest(input: CreateRequestInput): Promise<string> {
  const { data, error } = await getSupabaseClient().rpc("create_service_request", {
    p_service_id: input.serviceId,
    p_need_summary: input.needSummary.trim(),
    p_urgency: input.urgency,
    p_preferred_local_time: input.preferredLocalTime || null,
  });
  if (error) throw new Error("Unable to submit the service request.", { cause: error });
  if (typeof data !== "string") throw new Error("The request operation returned an invalid response.");
  return data;
}

export interface CustomerBusiness {
  id: string;
  name: string;
  business_type: string;
  time_zone: string;
}

export async function getCustomerBusiness(businessId: string): Promise<CustomerBusiness> {
  const { data, error } = await getSupabaseClient()
    .from("businesses")
    .select("id, name, business_type, time_zone")
    .eq("id", businessId)
    .maybeSingle();
  if (error) throw new Error("Unable to load the business profile.", { cause: error });
  if (!data) throw new Error("The business profile is unavailable.");
  return data as CustomerBusiness;
}
