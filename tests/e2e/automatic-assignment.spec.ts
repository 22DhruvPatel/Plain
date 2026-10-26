import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

interface AssignmentAuditRow {
  request_id: string;
  technician_id: string;
  rule_version: string;
  selected_open_request_count: number;
  candidate_open_request_counts: Array<{
    technician_id: string;
    open_requests: number;
  }>;
}

function isAssignmentAuditRow(value: unknown): value is AssignmentAuditRow {
  if (typeof value !== "object" || value === null) return false;
  const row = value as Partial<AssignmentAuditRow>;
  return typeof row.request_id === "string"
    && typeof row.technician_id === "string"
    && typeof row.rule_version === "string"
    && typeof row.selected_open_request_count === "number"
    && Array.isArray(row.candidate_open_request_counts)
    && row.candidate_open_request_counts.every((candidate) =>
      typeof candidate.technician_id === "string"
      && typeof candidate.open_requests === "number",
    );
}

function requiredEnvironmentValue(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for the local assignment workflow test.`);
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

async function submitRequest(page: Page, service: string, summary: string) {
  await page.goto("/customer/services");
  const serviceCard = page.locator(".service-card").filter({ hasText: service });
  await serviceCard.getByRole("button", { name: "Request this service" }).click();
  await page.getByLabel("Describe what you need").fill(summary);
  await page.getByLabel("Urgency").selectOption("Normal");
  await page.getByRole("button", { name: "Submit request" }).click();
  await expect(page.getByRole("heading", { name: "Request received" })).toBeVisible();
}

async function createSyntheticProfile(
  adminClient: SupabaseClient,
  email: string,
  role: "Administrator" | "Technician",
  technicianTier: "Standard" | "Experienced" | null,
  devVerified: boolean,
  password: string,
) {
  const { data, error } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw new Error(`Could not create synthetic ${role} account.`, { cause: error });

  const { error: profileError } = await adminClient.from("user_profiles").insert({
    user_id: data.user.id,
    role_name: role,
    business_id: null,
    display_name: email.split("@")[0],
    technician_tier: technicianTier,
    dev_verified: devVerified,
  });
  if (profileError) throw new Error(`Could not create synthetic ${role} profile.`, { cause: profileError });
  return data.user.id;
}

test("concurrent submissions serialize matching, unmatched requests retry, and Administrator access stays read-only", async ({ browser }) => {
  const url = requiredEnvironmentValue("VITE_SUPABASE_URL");
  const anonKey = requiredEnvironmentValue("VITE_SUPABASE_ANON_KEY");
  const serviceRoleKey = requiredEnvironmentValue("SUPABASE_SERVICE_ROLE_KEY");
  const adminClient = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const runId = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const { error: disableExistingError } = await adminClient
    .from("user_profiles")
    .update({ dev_verified: false })
    .eq("role_name", "Technician");
  if (disableExistingError) throw new Error("Could not isolate synthetic Technician fixtures.", { cause: disableExistingError });

  const standardPassword = `Std-${runId}-Synthetic!`;
  const experiencedPassword = `Exp-${runId}-Synthetic!`;
  const adminPassword = `Admin-${runId}-Synthetic!`;
  const adminEmail = `admin-${runId}@example.test`;
  const standardAId = await createSyntheticProfile(
    adminClient,
    `standard-a-${runId}@example.test`,
    "Technician",
    "Standard",
    true,
    standardPassword,
  );
  const standardBId = await createSyntheticProfile(
    adminClient,
    `standard-b-${runId}@example.test`,
    "Technician",
    "Standard",
    true,
    standardPassword,
  );
  const experiencedId = await createSyntheticProfile(
    adminClient,
    `experienced-${runId}@example.test`,
    "Technician",
    "Experienced",
    false,
    experiencedPassword,
  );
  await createSyntheticProfile(
    adminClient,
    adminEmail,
    "Administrator",
    null,
    false,
    adminPassword,
  );

  const customerContextA = await browser.newContext();
  const customerContextB = await browser.newContext();
  const customerPageA = await customerContextA.newPage();
  const customerPageB = await customerContextB.newPage();

  try {
    await Promise.all([
      createCustomer(customerPageA, `${runId}-a`),
      createCustomer(customerPageB, `${runId}-b`),
    ]);

    await Promise.all([
      submitRequest(customerPageA, "Network Check", `Synthetic concurrent request A ${runId}`),
      submitRequest(customerPageB, "Network Check", `Synthetic concurrent request B ${runId}`),
    ]);

    const { data: concurrentRequests, error: requestQueryError } = await adminClient
      .from("service_requests")
      .select("id, status, current_technician_id, need_summary")
      .in("need_summary", [
        `Synthetic concurrent request A ${runId}`,
        `Synthetic concurrent request B ${runId}`,
      ]);
    if (requestQueryError) throw new Error("Could not inspect synthetic matching requests.", { cause: requestQueryError });
    expect(concurrentRequests).toHaveLength(2);
    expect(concurrentRequests?.map((request) => request.status)).toEqual(["Assigned", "Assigned"]);
    expect(new Set(concurrentRequests?.map((request) => request.current_technician_id)).size).toBe(2);

    const requestIds = (concurrentRequests ?? []).map((request) => request.id);
    const { data: assignments, error: assignmentQueryError } = await adminClient
      .from("request_assignments")
      .select("request_id, technician_id, rule_version, selected_open_request_count, candidate_open_request_counts")
      .in("request_id", requestIds);
    if (assignmentQueryError) throw new Error("Could not inspect synthetic assignment audits.", { cause: assignmentQueryError });
    const assignmentRows = (assignments ?? []).filter(isAssignmentAuditRow);
    expect(assignmentRows).toHaveLength(2);
    expect(assignmentRows.map((assignment) => assignment.rule_version)).toEqual(["rule v1", "rule v1"]);
    expect(assignmentRows.map((assignment) => assignment.selected_open_request_count).sort()).toEqual([0, 0]);
    expect(assignmentRows.every((assignment) => assignment.candidate_open_request_counts.length === 2)).toBe(true);
    expect(assignmentRows.flatMap((assignment) => assignment.candidate_open_request_counts)
      .reduce((total, candidate) => total + candidate.open_requests, 0)).toBe(1);
    const firstDecision = assignmentRows.find((assignment) =>
      assignment.candidate_open_request_counts.every((candidate) => candidate.open_requests === 0),
    );
    expect(firstDecision?.technician_id).toBe([standardAId, standardBId].sort()[0]);
    expect(assignments?.every((assignment) =>
      assignment.technician_id === standardAId || assignment.technician_id === standardBId,
    )).toBe(true);

    await submitRequest(
      customerPageA,
      "Account and Password Recovery",
      `Synthetic unmatched request ${runId}`,
    );
    const { data: unmatchedRequest, error: unmatchedQueryError } = await adminClient
      .from("service_requests")
      .select("id, status")
      .eq("need_summary", `Synthetic unmatched request ${runId}`)
      .single();
    if (unmatchedQueryError) throw new Error("Could not inspect the unmatched synthetic request.", { cause: unmatchedQueryError });
    expect(unmatchedRequest.status).toBe("Awaiting assignment");

    const { error: eligibilityError } = await adminClient
      .from("user_profiles")
      .update({ dev_verified: true })
      .eq("user_id", experiencedId);
    if (eligibilityError) throw new Error("Could not update the synthetic eligibility fixture.", { cause: eligibilityError });
    const { data: retriedRequest, error: retryQueryError } = await adminClient
      .from("service_requests")
      .select("status, current_technician_id")
      .eq("id", unmatchedRequest.id)
      .single();
    if (retryQueryError) throw new Error("Could not inspect the retried synthetic request.", { cause: retryQueryError });
    expect(retriedRequest.status).toBe("Assigned");
    expect(retriedRequest.current_technician_id).toBe(experiencedId);

    const adminPage = await browser.newPage();
    await adminPage.goto("/sign-in");
    await adminPage.getByLabel("Email").fill(adminEmail);
    await adminPage.getByLabel("Password").fill(adminPassword);
    await adminPage.getByRole("button", { name: "Sign in" }).click();
    await expect(adminPage).toHaveURL(/\/admin\/requests$/);
    await expect(adminPage.getByRole("heading", { name: "Request queue" })).toBeVisible();
    await expect(adminPage.getByText("Synthetic Business", { exact: false }).first()).toBeVisible();
    await expect(adminPage.getByText(/rule v1 selected this Technician/i).first()).toBeAttached();
    await expect(adminPage.getByRole("button", { name: /assign|reassign/i })).toHaveCount(0);

    const adminApiClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: signInError } = await adminApiClient.auth.signInWithPassword({
      email: adminEmail,
      password: adminPassword,
    });
    if (signInError) throw new Error("Could not authenticate the synthetic Administrator API session.", { cause: signInError });

    const assignment = assignmentRows[0];
    if (!assignment) throw new Error("The synthetic assignment was not created.");
    const insertAttempt = await adminApiClient.from("request_assignments").insert({
      request_id: assignment.request_id,
      technician_id: standardAId,
      rule_version: "rule v1",
      candidate_open_request_counts: [],
      selected_open_request_count: 0,
    });
    const updateAttempt = await adminApiClient
      .from("request_assignments")
      .update({ technician_id: standardAId })
      .eq("request_id", assignment.request_id);
    const deleteAttempt = await adminApiClient
      .from("request_assignments")
      .delete()
      .eq("request_id", assignment.request_id);
    expect(insertAttempt.error?.code).toBe("42501");
    expect(updateAttempt.error?.code).toBe("42501");
    expect(deleteAttempt.error?.code).toBe("42501");

    await adminApiClient.auth.signOut();
    await adminPage.close();
  } finally {
    await customerContextA.close();
    await customerContextB.close();
  }
});
