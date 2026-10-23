import { describe, expect, it, vi } from "vitest";
import { seedDevelopmentAccounts } from "../../scripts/seed-dev.mjs";

function makeClient() {
  const users = new Map();
  const profiles = new Map();
  const client = {
    auth: {
      admin: {
        listUsers: vi.fn(async () => ({
          data: { users: [...users.values()] },
          error: null,
        })),
        createUser: vi.fn(async ({ email }) => {
          const user = { id: `user-${users.size + 1}`, email };
          users.set(email, user);
          return { data: { user }, error: null };
        }),
      },
    },
    from: vi.fn(() => ({
      upsert: vi.fn(async (rows) => {
        for (const row of rows) profiles.set(row.user_id, row);
        return { error: null };
      }),
    })),
  };
  return { client, users, profiles };
}

const localEnv = {
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_SERVICE_ROLE_KEY: "test-only-fake-key",
  ALLOW_DEV_SEED: "true",
};

describe("development seed safety", () => {
  it("creates one Administrator and two eligible Technicians per tier on local", async () => {
    const { client, users, profiles } = makeClient();

    await seedDevelopmentAccounts(client, localEnv);

    expect(users.size).toBe(5);
    expect([...profiles.values()].filter((profile) => profile.role_name === "Administrator")).toHaveLength(1);
    const technicians = [...profiles.values()].filter((profile) => profile.role_name === "Technician");
    expect(technicians.filter((profile) => profile.technician_tier === "Standard")).toHaveLength(2);
    expect(technicians.filter((profile) => profile.technician_tier === "Experienced")).toHaveLength(2);
    expect(technicians.every((profile) => profile.dev_verified)).toBe(true);
  });

  it("refuses hosted and production URLs before any writes", async () => {
    const { client, users, profiles } = makeClient();

    await expect(seedDevelopmentAccounts(client, {
      ...localEnv,
      SUPABASE_URL: "https://plain.supabase.co",
    })).rejects.toThrow();

    expect(users.size).toBe(0);
    expect(profiles.size).toBe(0);
    expect(client.auth.admin.createUser).not.toHaveBeenCalled();
  });

  it("refuses when the explicit opt-in is missing before any writes", async () => {
    const { client, users, profiles } = makeClient();

    await expect(seedDevelopmentAccounts(client, {
      ...localEnv,
      ALLOW_DEV_SEED: undefined,
    })).rejects.toThrow();

    expect(users.size).toBe(0);
    expect(profiles.size).toBe(0);
    expect(client.auth.admin.createUser).not.toHaveBeenCalled();
  });

  it("refuses when the database target cannot be determined", async () => {
    const { client, users, profiles } = makeClient();

    await expect(seedDevelopmentAccounts(client, {
      ...localEnv,
      SUPABASE_URL: "",
    })).rejects.toThrow();

    expect(users.size).toBe(0);
    expect(profiles.size).toBe(0);
    expect(client.auth.admin.createUser).not.toHaveBeenCalled();
  });

  it("is idempotent across repeated local runs", async () => {
    const { client, users, profiles } = makeClient();

    await seedDevelopmentAccounts(client, localEnv);
    await seedDevelopmentAccounts(client, localEnv);

    expect(users.size).toBe(5);
    expect(profiles.size).toBe(5);
  });
});