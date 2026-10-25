import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import App from "../../src/App.tsx";
import { AuthProvider } from "../../src/context/AuthContext.tsx";

describe("application shell", () => {
  it("renders a loading account state at the Customer signup entry", () => {
    const markup = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/sign-up"]}>
        <AuthProvider><App /></AuthProvider>
      </MemoryRouter>,
    );

    expect(markup).toContain("Loading account");
  });
});