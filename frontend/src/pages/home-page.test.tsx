import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "@/App";

function renderLanding() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <App />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Главная страница", () => {
  it("рассказывает про сервис и показывает карточку возможностей", () => {
    renderLanding();

    expect(screen.getByText("БЫСТРАЯ ЗАПИСЬ НА ЗВОНОК")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Calendar" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Один экран, понятные слоты, быстрая бронь. Выберите время и запишитесь на звонок без лишних шагов.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Что доступно прямо сейчас" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Типы встреч с разной длительностью, слоты с 09:00 до 18:00 по Москве",
      "Проверка конфликта при бронировании — одна встреча на слот",
      "Запись на 30 дней вперёд и предстоящие записи в разделе владельца",
    ]);
    expect(screen.queryByText("Ограничения MVP")).not.toBeInTheDocument();
  });

  it("ведёт на запись из hero и из шапки", () => {
    renderLanding();

    const heroLink = within(screen.getByRole("main")).getByRole("link", { name: "Записаться" });
    expect(heroLink).toHaveAttribute("href", "/book");

    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: "Calendar" })).toHaveAttribute("href", "/");
    expect(within(header).getByRole("link", { name: "Записаться" })).toHaveAttribute(
      "href",
      "/book",
    );
    expect(
      within(header).queryByRole("link", { name: "Предстоящие записи" }),
    ).not.toBeInTheDocument();
    expect(within(header).queryByRole("link", { name: "Главная" })).not.toBeInTheDocument();
    expect(document.querySelector('a[href="/bookings"]')).toBeNull();
  });

  it("держит ссылку на страницу владельца в футере", () => {
    renderLanding();

    const footer = screen.getByRole("contentinfo");
    expect(
      within(footer).getByText("Учебный проект: сервис бронирования звонков (Go + React)."),
    ).toBeInTheDocument();
    expect(within(footer).getByRole("link", { name: "Для владельца" })).toHaveAttribute(
      "href",
      "/owner",
    );
  });

  it("не делает запросов к API", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    renderLanding();

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
