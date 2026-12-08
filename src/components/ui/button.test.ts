import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Button } from "./button";

describe("Button", () => {
  it("la couleur « accent » prend les tokens nav-active et nav-hover du thème, jamais une couleur écrite en dur", () => {
    const html = renderToStaticMarkup(
      createElement(Button, { color: "accent" }, "Nouvelle formation"),
    );

    expect(html).toContain("bg-nav-active");
    expect(html).toContain("hover:bg-nav-hover");
    expect(html).not.toMatch(/#[0-9a-f]{3,6}/i);
  });
});
