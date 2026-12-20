import { describe, expect, it } from "vitest";

import apiSource from "./lib/api.ts?raw";
import bookPageSource from "./pages/book-page.tsx?raw";
import ownerPageSource from "./pages/owner-page.tsx?raw";
import typesSource from "./types/index.ts?raw";

describe("Использование сгенерированного SDK и границы доменных правил", () => {
  it("клиент API и типы используют сгенерированный @calendar/api-sdk", () => {
    expect(apiSource).toMatch(/from "@calendar\/api-sdk"/);
    expect(apiSource).toContain("new BookingCalendarClient(");
    expect(apiSource).toContain(".meetingTypesClient.");
    expect(apiSource).toContain(".bookingsClient.");
    expect(apiSource).toContain(".ownerBookingsClient.");
    expect(typesSource).toMatch(/from "@calendar\/api-sdk"/);
  });

  it("страницы не дублируют расчёт доступности и пересечений слотов", () => {
    for (const source of [bookPageSource, ownerPageSource]) {
      expect(source).not.toMatch(/\b(overlaps?|isSlotAvailable|workingHours|bookingWindow)\b/i);
    }
    expect(bookPageSource).toContain("api.getMeetingTypeSlots");
    expect(bookPageSource).toContain('slot.status === "booked"');
    expect(bookPageSource).not.toContain(".durationMinutes *");
  });
});
