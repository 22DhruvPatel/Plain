import { getSupabaseClient } from "../supabase/client.ts";

export interface ServiceOffering {
  id: string;
  name: string;
  customer_description: string;
  fixed_price_cad_cents: number;
}

export function formatCadPrice(cents: number): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
  }).format(cents / 100) + " CAD";
}

export async function listServiceOfferings(): Promise<ServiceOffering[]> {
  const { data, error } = await getSupabaseClient()
    .from("service_catalog")
    .select("id, name, customer_description, fixed_price_cad_cents")
    .eq("active", true)
    .order("name");
  if (error) throw new Error("Unable to load service offerings.", { cause: error });
  return (data ?? []) as ServiceOffering[];
}
