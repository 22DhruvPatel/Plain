import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import App from "../../src/App.tsx";

describe("application shell", () => {
  it("renders the Plain shell without a browser DOM", () => {
    const markup = renderToStaticMarkup(<App />);

    expect(markup).toContain("<h1>Plain</h1>");
    expect(markup).toContain("The local application shell is ready.");
  });
});