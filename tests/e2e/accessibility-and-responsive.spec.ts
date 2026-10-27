import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

function requiredEnvironmentValue(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for accessibility and responsive tests.`);
  return value;
}

async function createSyntheticProfile(
  client: SupabaseClient,
  email: string,
  role: "Technician" | "Administrator",
  password: string,
): Promise<void> {
  const { data, error } = await client.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw new Error(`Could not create synthetic ${role} account.`, { cause: error });

  const { error: profileError } = await client.from("user_profiles").insert({
    user_id: data.user.id,
    role_name: role,
    business_id: null,
    display_name: email.split("@")[0],
    technician_tier: role === "Technician" ? "Standard" : null,
    dev_verified: role === "Technician",
  });
  if (profileError) throw new Error(`Could not create synthetic ${role} profile.`, { cause: profileError });
}

async function createCustomer(page: Page, suffix: string): Promise<void> {
  await page.goto("/sign-up");
  await expect(page.getByLabel("Your name")).toBeVisible();
  await page.getByLabel("Your name").fill(`Synthetic Owner ${suffix}`);
  await page.getByLabel("Business name").fill(`Synthetic Business ${suffix}`);
  await page.getByLabel("Business type").selectOption("clinic");
  await page.getByLabel("Business time zone").fill("America/Toronto");
  await page.getByLabel("Email").fill(`customer-${suffix}@example.test`);
  await page.getByLabel("Password").fill("SyntheticPass123!");
  await page.getByRole("button", { name: "Create customer account" }).click();
  await expect(page).toHaveURL(/\/customer\/services$/);
}

async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const hasOverflow = await page.evaluate(() =>
    document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasOverflow, `horizontal overflow on ${page.url()}`).toBe(false);
}

async function tabTo(page: Page, locator: ReturnType<Page["getByRole"]>): Promise<void> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (await locator.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("The control was not reachable through keyboard tab navigation.");
}

async function expectVisibleKeyboardFocus(page: Page): Promise<void> {
  const focusIsVisible = await page.evaluate(() => {
    const activeElement = document.activeElement;
    if (!(activeElement instanceof HTMLElement)) return false;
    const style = window.getComputedStyle(activeElement);
    return style.outlineStyle !== "none" && style.outlineWidth !== "0px";
  });
  expect(focusIsVisible).toBe(true);
}

test("Customer, Technician, and Administrator journeys are keyboard-usable and responsive", async ({ page }) => {
  const url = requiredEnvironmentValue("VITE_SUPABASE_URL");
  if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname)) {
    throw new Error("Accessibility browser fixtures may only use the local Supabase project.");
  }
  const serviceRoleKey = requiredEnvironmentValue("SUPABASE_SERVICE_ROLE_KEY");
  const adminClient = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const runId = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const technicianEmail = `accessibility-technician-${runId}@example.test`;
  const administratorEmail = `accessibility-admin-${runId}@example.test`;
  const technicianPassword = `Tech-${runId}-Synthetic!`;
  const administratorPassword = `Admin-${runId}-Synthetic!`;

  const { error: disableExistingError } = await adminClient
    .from("user_profiles")
    .update({ dev_verified: false })
    .eq("role_name", "Technician");
  if (disableExistingError) throw new Error("Could not isolate synthetic Technician fixtures.", { cause: disableExistingError });

  await createSyntheticProfile(adminClient, technicianEmail, "Technician", technicianPassword);
  await createSyntheticProfile(adminClient, administratorEmail, "Administrator", administratorPassword);
  await page.setViewportSize({ width: 375, height: 812 });

  await page.goto("/sign-up");
  const signUpFields = page.locator("form[aria-label='Create your business account'] input, form[aria-label='Create your business account'] select");
  const signUpFieldCount = await signUpFields.count();
  expect(signUpFieldCount).toBeGreaterThan(0);
  for (let index = 0; index < signUpFieldCount; index += 1) {
    const field = signUpFields.nth(index);
    await expect(field).toBeVisible();
    expect(await field.evaluate((element) =>
      element instanceof HTMLInputElement || element instanceof HTMLSelectElement
        ? element.labels?.length === 1
        : false,
    )).toBe(true);
  }
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Your name")).toBeFocused();
  await expectVisibleKeyboardFocus(page);
  await assertNoHorizontalOverflow(page);
  await createCustomer(page, runId);

  const requestSummary = `Synthetic accessible request ${runId}`;
  await page.locator(".service-card")
    .filter({ hasText: "Network Check" })
    .getByRole("button", { name: "Request this service" })
    .click();
  await expect(page.getByLabel("Describe what you need")).toBeVisible();
  await expect(page.getByLabel("Urgency")).toBeVisible();
  for (const field of ["Service", "Describe what you need", "Urgency", "Preferred local time (optional)"]) {
    const labeledField = page.getByLabel(field, { exact: true });
    await expect(labeledField).toBeVisible();
    expect(await labeledField.getAttribute("id")).toBeTruthy();
  }
  await page.getByLabel("Describe what you need").fill(requestSummary);
  await page.getByLabel("Urgency").selectOption("Normal");
  await page.getByRole("button", { name: "Submit request" }).click();
  await expect(page.getByRole("heading", { name: "Request received" })).toBeVisible();
  await assertNoHorizontalOverflow(page);

  await page.getByRole("link", { name: "View your requests" }).click();
  await expect(page.getByRole("heading", { name: "My requests" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Network Check.*Assigned/ })).toBeVisible();
  await assertNoHorizontalOverflow(page);

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(technicianEmail);
  await page.getByLabel("Password").fill(technicianPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/technician\/requests$/);
  await expect(page.getByRole("heading", { name: "My assigned requests" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Network Check.*Assigned/ })).toBeVisible();
  await tabTo(page, page.getByRole("link", { name: /Network Check.*Assigned/ }));
  await expectVisibleKeyboardFocus(page);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Start work" })).toBeVisible();
  await assertNoHorizontalOverflow(page);

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(administratorEmail);
  await page.getByLabel("Password").fill(administratorPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin\/requests$/);
  await expect(page.getByRole("heading", { name: "Request queue" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Administrator audit events" })).toBeVisible();
  await tabTo(page, page.getByRole("link", { name: "Request queue" }));
  await expectVisibleKeyboardFocus(page);
  await assertNoHorizontalOverflow(page);

  await page.setViewportSize({ width: 768, height: 1024 });
  await assertNoHorizontalOverflow(page);
});
