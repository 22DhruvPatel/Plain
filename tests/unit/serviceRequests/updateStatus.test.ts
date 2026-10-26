import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateRequestStatus } from "../../../src/lib/service-requests/updateRequestStatus.ts";

const { rpc } = vi.hoisted(() => ({
  rpc: vi.fn(),
}));

vi.mock("../../../src/lib/supabase/client.ts", () => ({
  getSupabaseClient: () => ({ rpc }),
}));

describe("updateRequestStatus", () => {
  beforeEach(() => rpc.mockReset());

  it("calls the trusted transition operation and returns its status", async () => {
    rpc.mockResolvedValue({ data: "In progress", error: null });

    await expect(updateRequestStatus("request-1", "In progress")).resolves.toBe("In progress");
    expect(rpc).toHaveBeenCalledWith("transition_service_request", {
      p_request_id: "request-1",
      p_target_status: "In progress",
    });
  });

  it("returns a safe stale-state message when the request has moved", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "Request status has changed. Refresh and try again." },
    });

    await expect(updateRequestStatus("request-1", "Completed"))
      .rejects.toThrow("This request has changed. Refresh it and try again.");
  });

  it("returns a safe permission message when the Technician is not assigned", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "42501", message: "Only the assigned Technician can update this request." },
    });

    await expect(updateRequestStatus("request-1", "In progress"))
      .rejects.toThrow("You are not authorized to update this request.");
  });

  it("does not expose database details for other operation failures", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "XX000", message: "private database diagnostics" },
    });

    await expect(updateRequestStatus("request-1", "In progress"))
      .rejects.toThrow("Unable to update the request status.");
  });

  it("rejects an invalid RPC response", async () => {
    rpc.mockResolvedValue({ data: "Assigned", error: null });

    await expect(updateRequestStatus("request-1", "In progress"))
      .rejects.toThrow("The status operation returned an invalid response.");
  });
});
