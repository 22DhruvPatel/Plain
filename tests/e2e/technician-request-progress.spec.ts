import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

function requiredEnvironmentValue(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for the local Technician workflow test.`);
  return value;
}

async function createCustomer(page: Page, suffix: string) {
  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill(`Synthetic Owner ${suffix}`);
  await page.getByLabel("Business name").fill(`Synthetic Business ${suffix}`);
  await page.getByLabel("Business type").selectOption("clinic");
  await page.getByLabel("Business time zone").fill("America/Toronto");
  await page.getByLabel("Email").fill(`customer-${suffix}@example.test`);
  await page.getByLabel("Password").fill("SyntheticPass123!");
  await page.getByRole("button", { name: "Create customer account" }).click();
  await expect(page).toHaveURL(/\/customer\/services$/);
}

async function createTechnician(
  adminClient: SupabaseClient,
  email: string,
  password: string,
  devVerified: boolean,
): Promise<string> {
  const { data, error } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw new Error("Could not create a synthetic Technician account.", { cause: error });

  const { error: profileError } = await adminClient.from("user_profiles").insert({
    user_id: data.user.id,
    role_name: "Technician",
    business_id: null,
    display_name: email.split("@")[0],
    technician_tier: "Standard",
    dev_verified: devVerified,
  });
  if (profileError) throw new Error("Could not create a synthetic Technician profile.", { cause: profileError });
  return data.user.id;
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("assigned Technician progresses work and the Customer sees immutable status history", async ({ browser }) => {
  const url = requiredEnvironmentValue("VITE_SUPABASE_URL");
  const anonKey = requiredEnvironmentValue("VITE_SUPABASE_ANON_KEY");
  const serviceRoleKey = requiredEnvironmentValue("SUPABASE_SERVICE_ROLE_KEY");
  const adminClient = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const runId = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const technicianPassword = `Tech-${runId}-Synthetic!`;
  const otherPassword = `Other-${runId}-Synthetic!`;
  const technicianEmail = `assigned-${runId}@example.test`;
  const otherEmail = `other-${runId}@example.test`;

  const { error: disableExistingError } = await adminClient
    .from("user_profiles")
    .update({ dev_verified: false })
    .eq("role_name", "Technician");
  if (disableExistingError) throw new Error("Could not isolate synthetic Technician fixtures.", { cause: disableExistingError });

  const technicianId = await createTechnician(
    adminClient,
    technicianEmail,
    technicianPassword,
    true,
  );
  const otherTechnicianId = await createTechnician(
    adminClient,
    otherEmail,
    otherPassword,
    false,
  );
  const customerContext = await browser.newContext();
  const assignedContext = await browser.newContext();
  const otherContext = await browser.newContext();
  const customerPage = await customerContext.newPage();
  const assignedPage = await assignedContext.newPage();
  const otherPage = await otherContext.newPage();

  try {
    await createCustomer(customerPage, runId);
    await customerPage.locator(".service-card")
      .filter({ hasText: "Network Check" })
      .getByRole("button", { name: "Request this service" })
      .click();
    const requestSummary = `Synthetic Technician progress request ${runId}`;
    await customerPage.getByLabel("Describe what you need").fill(requestSummary);
    await customerPage.getByLabel("Urgency").selectOption("Normal");
    await customerPage.getByRole("button", { name: "Submit request" }).click();
    await expect(customerPage.getByRole("heading", { name: "Request received" })).toBeVisible();

    const { data: request, error: requestError } = await adminClient
      .from("service_requests")
      .select("id, status, current_technician_id")
      .eq("need_summary", requestSummary)
      .single();
    if (requestError) throw new Error("Could not inspect the synthetic Technician request.", { cause: requestError });
    expect(request.status).toBe("Assigned");
    expect(request.current_technician_id).toBe(technicianId);

    await signIn(otherPage, otherEmail, otherPassword);
    await expect(otherPage).toHaveURL(/\/technician\/requests$/);
    await expect(otherPage.getByRole("heading", { name: "No assigned requests" })).toBeVisible();
    await otherPage.goto(`/technician/requests/${request.id}`);
    await expect(otherPage.getByRole("heading", { name: "Request unavailable" })).toBeVisible();

    const otherApiClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: otherSignInError } = await otherApiClient.auth.signInWithPassword({
      email: otherEmail,
      password: otherPassword,
    });
    if (otherSignInError) throw new Error("Could not authenticate the unrelated Technician API session.", { cause: otherSignInError });
    const deniedTransition = await otherApiClient.rpc("transition_service_request", {
      p_request_id: request.id,
      p_target_status: "In progress",
    });
    expect(deniedTransition.error?.code).toBe("42501");
    await otherApiClient.auth.signOut();

    await signIn(assignedPage, technicianEmail, technicianPassword);
    await expect(assignedPage).toHaveURL(/\/technician\/requests$/);
    const assignedRequestLink = assignedPage.getByRole("link", {
      name: new RegExp(`Network Check Synthetic Business ${runId} .*Assigned`),
    });
    await expect(assignedRequestLink).toBeVisible();
    await assignedRequestLink.click();
    await expect(assignedPage.getByRole("heading", { name: "Assigned" })).toBeVisible();
    await assignedPage.getByRole("button", { name: "Start work" }).click();
    await expect(assignedPage.getByRole("heading", { name: "In progress" })).toBeVisible();
    await assignedPage.getByRole("button", { name: "Mark complete" }).click();
    await expect(assignedPage.getByRole("heading", { name: "Completed" })).toBeVisible();
    await expect(assignedPage.getByRole("button", { name: /start work|mark complete/i })).toHaveCount(0);
    await expect(assignedPage.locator(".history-list li")).toHaveCount(4);

    await customerPage.goto(`/customer/requests/${request.id}`);
    await expect(customerPage.getByRole("heading", { name: "Completed" })).toBeVisible();
    await expect(customerPage.getByText(/Technician update/i)).toHaveCount(2);
    await expect(customerPage.locator(".history-list li")).toHaveCount(4);

    const { data: transitionHistory, error: historyError } = await adminClient
      .from("request_status_history")
      .select("previous_status, new_status, actor_type, actor_user_id")
      .eq("request_id", request.id)
      .order("changed_at");
    if (historyError) throw new Error("Could not inspect the status transition history.", { cause: historyError });
    expect(transitionHistory?.map((entry) => entry.new_status)).toEqual([
      "Submitted",
      "Assigned",
      "In progress",
      "Completed",
    ]);
    expect(transitionHistory?.filter((entry) =>
      entry.actor_type === "user" && entry.actor_user_id === technicianId,
    )).toHaveLength(2);
    expect(otherTechnicianId).not.toBe(technicianId);
  } finally {
    await customerContext.close();
    await assignedContext.close();
    await otherContext.close();
  }
});
