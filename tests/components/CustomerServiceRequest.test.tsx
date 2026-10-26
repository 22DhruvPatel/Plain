// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ServiceRequestForm } from "../../src/components/forms/ServiceRequestForm.tsx";
import { formatCadPrice } from "../../src/lib/service-catalog/listServiceOfferings.ts";
import type { ServiceOffering } from "../../src/lib/service-catalog/listServiceOfferings.ts";
import { MemoryRouter } from "react-router-dom";

const offerings: ServiceOffering[] = [
  {
    id: "network-check",
    name: "Network Check",
    customer_description: "Observe Wi-Fi, speed, and signal and provide a report. No configuration changes are made.",
    fixed_price_cad_cents: 9500,
  },
  {
    id: "account-recovery",
    name: "Account and Password Recovery",
    customer_description: "Recover access to an account using approved identity and recovery steps.",
    fixed_price_cad_cents: 4500,
  },
];

afterEach(cleanup);

describe("Customer service request", () => {
  it("formats fixed prices as CAD", () => {
    expect(formatCadPrice(9500)).toBe("$95.00 CAD");
    expect(formatCadPrice(4500)).toBe("$45.00 CAD");
  });

  it("requires the service, need, and urgency and keeps preferred time optional", async () => {
    const onSubmit = vi.fn();
    render(<ServiceRequestForm offerings={offerings} onSubmit={onSubmit} />);

    expect(screen.getByLabelText(/^service$/i)).toBeRequired();
    expect(screen.getByLabelText(/describe what you need/i)).toBeRequired();
    expect(screen.getByLabelText(/urgency/i)).toBeRequired();
    expect(screen.getByLabelText(/preferred local time/i)).not.toBeRequired();
    fireEvent.submit(screen.getByRole("form", { name: /new service request/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/select a service/i);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows the fixed price, sensitive-data warning, read-only scope, and no payment form", () => {
    render(<ServiceRequestForm offerings={offerings} onSubmit={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/^service$/i), { target: { value: "network-check" } });

    expect(screen.getByText("$95.00 CAD")).toBeInTheDocument();
    expect(screen.getByText(/do not include passwords, credentials, or sensitive client information/i)).toBeInTheDocument();
    expect(screen.getByText(/no configuration changes are made/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/card number|payment/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /pay/i })).not.toBeInTheDocument();
  });

  it("submits without a preferred time and does not ask for credentials", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <MemoryRouter>
        <ServiceRequestForm offerings={offerings} onSubmit={onSubmit} />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/^service$/i), { target: { value: "network-check" } });
    fireEvent.change(screen.getByLabelText(/describe what you need/i), {
      target: { value: "Please check Wi-Fi coverage in the meeting room." },
    });
    fireEvent.change(screen.getByLabelText(/urgency/i), { target: { value: "Normal" } });
    fireEvent.click(screen.getByRole("button", { name: /submit request/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({
      serviceId: "network-check",
      needSummary: "Please check Wi-Fi coverage in the meeting room.",
      urgency: "Normal",
      preferredLocalTime: null,
    }));
    expect(await screen.findByRole("status")).toHaveTextContent(/request received/i);
    expect(screen.getByRole("status")).toHaveTextContent(/preferred time is a request, not a confirmed appointment/i);
    expect(screen.queryByLabelText(/password|credential/i)).not.toBeInTheDocument();
  });
});
