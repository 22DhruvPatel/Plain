// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import {
  RequestStatusHistory,
  type RequestStatusHistoryEntry,
} from "../../src/components/service-requests/RequestStatusHistory.tsx";

afterEach(cleanup);

describe("Request status history", () => {
  it("shows status, actor category, and localized time without exposing actor IDs", () => {
    const entries: RequestStatusHistoryEntry[] = [{
      id: "history-1",
      previous_status: "Assigned",
      new_status: "In progress",
      actor_type: "user",
      changed_at: "2026-10-26T12:00:00.000Z",
    }];

    const { container } = render(
      <RequestStatusHistory entries={entries} timeZone="America/Toronto" />,
    );

    expect(screen.getByText("In progress")).toBeInTheDocument();
    expect(screen.getByText(/Technician update · Previous status: Assigned/i)).toBeInTheDocument();
    expect(container.querySelector("time")?.dateTime).toBe("2026-10-26T12:00:00.000Z");
    expect(container.textContent).not.toContain("history-1");
  });

  it("shows an explicit empty history state", () => {
    render(<RequestStatusHistory entries={[]} timeZone="UTC" />);

    expect(screen.getByText(/status history is not available/i)).toBeInTheDocument();
  });
});
