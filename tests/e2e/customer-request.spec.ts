import { expect, test } from "@playwright/test";

async function createCustomer(page: import("@playwright/test").Page, suffix: string) {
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

test("Customer submits a request and another business cannot see it", async ({ page }) => {
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  await createCustomer(page, suffix);

  await expect(page.getByRole("heading", { name: "Services" })).toBeVisible();
  await page.getByRole("link", { name: "My business" }).click();
  await expect(page.getByRole("heading", { name: "My business" })).toBeVisible();
  await expect(page.getByText(`Synthetic Business ${suffix}`)).toBeVisible();
  await page.getByRole("link", { name: "Services" }).click();
  const networkService = page.locator(".service-card").filter({ hasText: "Network Check" });
  await networkService.getByRole("button", { name: "Request this service" }).click();
  await expect(page.getByRole("heading", { name: "Request a service" })).toBeVisible();
  await page.getByLabel("Describe what you need").fill("Please check the synthetic office Wi-Fi coverage.");
  await page.getByLabel("Urgency").selectOption("Normal");
  await page.getByRole("button", { name: "Submit request" }).click();
  await expect(page.getByRole("heading", { name: "Request received" })).toBeVisible();
  await expect(page.getByText(/preferred time is a request, not a confirmed appointment/i)).toBeVisible();
  await expect(page.getByText(/no payment is collected/i)).toBeVisible();

  await page.getByRole("link", { name: "View your requests" }).click();
  await expect(page.getByRole("heading", { name: "My requests" })).toBeVisible();
  await expect(page.getByText("Network Check")).toBeVisible();
  await expect(page.locator(".request-list")).toContainText(/Assigned|Awaiting assignment/);

  await page.getByRole("button", { name: "Sign out" }).click();
  await createCustomer(page, `${suffix}-other`);
  await page.getByRole("link", { name: "My requests" }).click();
  await expect(page.getByRole("heading", { name: "No requests yet" })).toBeVisible();
});
