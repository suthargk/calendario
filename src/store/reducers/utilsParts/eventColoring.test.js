import { describe, expect, it } from "vitest";

import { getColorOnEventCard } from "./eventColoring";

describe("getColorOnEventCard", () => {
  it("keeps a color an event already has, unless the list on screen has one for it", () => {
    const [prepared, fresh, onScreen] = getColorOnEventCard(
      {
        items: [
          { id: "a", color: "red", attendees: [{ email: "x@y.z", color: "teal" }] },
          { id: "b" },
          { id: "c", color: "red" },
        ],
      },
      [{ id: "c", color: "blue" }],
    );
    expect(prepared.color).toBe("red");
    expect(prepared.attendees[0].color).toBe("teal");
    expect(typeof fresh.color).toBe("string");
    expect(onScreen.color).toBe("blue");
  });
});
