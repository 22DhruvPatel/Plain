// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SignUpForm } from "../../src/pages/auth/SignUpPage.tsx";

afterEach(cleanup);

describe("Customer signup form", () => {
  it("labels all required fields and keeps role and business owner out of the form", () => {
    const onSubmit = vi.fn();
    render(<SignUpForm onSubmit={onSubmit} />);

    expect(screen.getByLabelText(/your name/i)).toBeRequired();
    expect(screen.getByLabelText(/business name/i)).toBeRequired();
    expect(screen.getByLabelText(/business type/i)).toBeRequired();
    expect(screen.getByLabelText(/time zone/i)).toBeRequired();
    expect(screen.getByLabelText(/email/i)).toBeRequired();
    expect(screen.getByLabelText(/password/i)).toBeRequired();
    expect(screen.queryByLabelText(/role|owner id/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /create customer account/i })).toBeInTheDocument();
  });

  it("shows inline validation for missing information", async () => {
    render(<SignUpForm onSubmit={vi.fn()} />);
    fireEvent.submit(screen.getByRole("form", { name: /create your business account/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/complete the required fields/i);
  });

  it("submits business details and surfaces a safe error if signup fails", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("raw auth provider detail"));
    render(<SignUpForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: "Avery Owner" } });
    fireEvent.change(screen.getByLabelText(/business name/i), { target: { value: "Synthetic Clinic" } });
    fireEvent.change(screen.getByLabelText(/business type/i), { target: { value: "clinic" } });
    fireEvent.change(screen.getByLabelText(/time zone/i), { target: { value: "America/Toronto" } });
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: "avery@example.test" } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: "SafeTestPassword123!" } });
    fireEvent.click(screen.getByRole("button", { name: /create customer account/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({
      displayName: "Avery Owner",
      businessName: "Synthetic Clinic",
      businessType: "clinic",
      timeZone: "America/Toronto",
      email: "avery@example.test",
      password: "SafeTestPassword123!",
    }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not create your account/i);
    expect(screen.getByRole("alert")).not.toHaveTextContent(/raw auth provider detail/i);
  });
});
