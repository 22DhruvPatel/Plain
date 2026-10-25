import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "../supabase/client.ts";

export type BusinessType = "clinic" | "law_firm" | "tax_clinic" | "other_small_office";

export interface CustomerBusinessInput {
  displayName: string;
  businessName: string;
  businessType: BusinessType;
  timeZone: string;
}

export interface CustomerSignUpInput extends CustomerBusinessInput {
  email: string;
  password: string;
}

export interface SignUpCustomerResult {
  confirmationRequired: boolean;
}

async function createCustomerBusiness(
  client: SupabaseClient,
  input: CustomerBusinessInput,
): Promise<void> {
  const { error } = await client.rpc("create_customer_business", {
    p_business_name: input.businessName,
    p_business_type: input.businessType,
    p_time_zone: input.timeZone,
    p_display_name: input.displayName,
  });
  if (error) throw new Error("Unable to create the customer business profile.", { cause: error });
}

export async function signUpCustomer(
  input: CustomerSignUpInput,
): Promise<SignUpCustomerResult> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.signUp({
    email: input.email,
    password: input.password,
  });
  if (error) throw new Error("Unable to create the account.", { cause: error });

  if (!data.session) {
    return { confirmationRequired: true };
  }

  await createCustomerBusiness(client, input);
  return { confirmationRequired: false };
}

export async function completeCustomerBusiness(
  input: CustomerBusinessInput,
): Promise<void> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.getUser();
  if (error) throw new Error("Unable to verify the signed-in account.", { cause: error });
  if (!data.user) throw new Error("Sign in before completing the business profile.");
  await createCustomerBusiness(client, input);
}
