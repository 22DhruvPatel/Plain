import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";

export function assertDevelopmentSeedEnvironment(env) {
  const rawUrl = env.SUPABASE_URL;
  if (typeof rawUrl !== "string" || rawUrl.length === 0) {
    throw new Error("SUPABASE_URL must identify a local database target.");
  }

  let target;
  try {
    target = new URL(rawUrl);
  } catch {
    throw new Error("SUPABASE_URL is not a valid URL; refusing to seed.");
  }

  if (target.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(target.hostname)) {
    throw new Error("Development seed is allowed only for localhost or 127.0.0.1.");
  }

  if (env.ALLOW_DEV_SEED !== "true") {
    throw new Error("Set ALLOW_DEV_SEED=true to opt in to local synthetic seeding.");
  }

  if (typeof env.SUPABASE_SERVICE_ROLE_KEY !== "string" || env.SUPABASE_SERVICE_ROLE_KEY.length === 0) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY must be provided through the local process environment.");
  }

  return { url: target.toString(), serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY };
}

const seedAccounts = [
  { email: "plain-dev-admin@example.test", role_name: "Administrator", technician_tier: null },
  { email: "plain-dev-standard-01@example.test", role_name: "Technician", technician_tier: "Standard" },
  { email: "plain-dev-standard-02@example.test", role_name: "Technician", technician_tier: "Standard" },
  { email: "plain-dev-experienced-01@example.test", role_name: "Technician", technician_tier: "Experienced" },
  { email: "plain-dev-experienced-02@example.test", role_name: "Technician", technician_tier: "Experienced" },
];

export async function seedDevelopmentAccounts(client, env) {
  assertDevelopmentSeedEnvironment(env);

  const { data: listed, error: listError } = await client.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listError) throw new Error("Unable to list local seed accounts.", { cause: listError });

  const existingByEmail = new Map(listed.users.map((user) => [user.email, user]));
  const profiles = [];

  for (const account of seedAccounts) {
    let user = existingByEmail.get(account.email);
    if (!user) {
      const { data, error } = await client.auth.admin.createUser({
        email: account.email,
        password: randomBytes(32).toString("base64url"),
        email_confirm: true,
      });
      if (error) throw new Error(`Unable to create local seed account ${account.email}.`, { cause: error });
      user = data.user;
    }

    profiles.push({
      user_id: user.id,
      role_name: account.role_name,
      business_id: null,
      display_name: account.email.split("@")[0],
      technician_tier: account.technician_tier,
      dev_verified: account.role_name === "Technician",
    });
  }

  const { error: upsertError } = await client
    .from("user_profiles")
    .upsert(profiles, { onConflict: "user_id" });
  if (upsertError) throw new Error("Unable to upsert local seed profiles.", { cause: upsertError });

  return { administratorCount: 1, standardTechnicianCount: 2, experiencedTechnicianCount: 2 };
}

async function main() {
  const { url, serviceRoleKey } = assertDevelopmentSeedEnvironment(process.env);
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  await seedDevelopmentAccounts(client, process.env);
  console.log("Seeded one synthetic Administrator and four eligible synthetic Technicians.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`Development seed refused or failed: ${error.message}`);
    process.exitCode = 1;
  });
}