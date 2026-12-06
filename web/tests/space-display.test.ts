import { describe, expect, it } from "vitest";
import { extractSpaceUidFromName, formatSpaceUidForDisplay, getDuplicateSpaceTitles, sortSpacesByOrder } from "@/lib/space-display";

describe("Space display identity", () => {
  it("keeps short custom UIDs intact and compacts UUIDs to eight visible hex characters", () => {
    expect(extractSpaceUidFromName("spaces/research-notes")).toBe("research-notes");
    expect(formatSpaceUidForDisplay("spaces/research-notes")).toBe("research-notes");
    expect(formatSpaceUidForDisplay("spaces/123e4567-e89b-12d3-a456-426614174000")).toBe("123e4567…");
  });

  it("shows both ends of long custom UIDs", () => {
    expect(formatSpaceUidForDisplay("spaces/customer-support-production")).toBe("customer…uction");
    expect(formatSpaceUidForDisplay("spaces/customer-support-development")).toBe("customer…opment");
  });

  it("marks only titles that match exactly", () => {
    const duplicates = getDuplicateSpaceTitles([{ title: "Product" }, { title: "Research" }, { title: "Product" }, { title: "product" }]);

    expect([...duplicates]).toEqual(["Product"]);
  });
});

describe("sortSpacesByOrder", () => {
  const spaces = [{ name: "spaces/a" }, { name: "spaces/b" }, { name: "spaces/c" }];

  it("orders listed spaces first and keeps unlisted spaces in server order after them", () => {
    expect(sortSpacesByOrder(spaces, ["spaces/c", "spaces/a"]).map((space) => space.name)).toEqual(["spaces/c", "spaces/a", "spaces/b"]);
  });

  it("keeps the server order when nothing was saved", () => {
    expect(sortSpacesByOrder(spaces, []).map((space) => space.name)).toEqual(["spaces/a", "spaces/b", "spaces/c"]);
  });

  it("ignores order entries that no longer match a space and does not mutate the input", () => {
    expect(sortSpacesByOrder(spaces, ["spaces/gone", "spaces/b"]).map((space) => space.name)).toEqual(["spaces/b", "spaces/a", "spaces/c"]);
    expect(spaces.map((space) => space.name)).toEqual(["spaces/a", "spaces/b", "spaces/c"]);
  });
});
