import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "@/App";

function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Маршруты и навигация", () => {
  it("показывает 404 в общем макете для неизвестного адреса", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    renderApp("/unknown-page");

    expect(
      screen.getByRole("heading", { level: 1, name: "Страница не найдена" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();

    const homeLink = screen.getByRole("link", { name: "На главную" });
    expect(homeLink).toHaveAttribute("href", "/");

    fireEvent.click(homeLink);

    expect(screen.getByRole("heading", { level: 1, name: "Calendar" })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("показывает 404 для удалённого маршрута /bookings", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    renderApp("/bookings");

    expect(
      screen.getByRole("heading", { level: 1, name: "Страница не найдена" }),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("перенаправляет /home на главную без запросов к API", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    renderApp("/home");

    expect(screen.getByRole("heading", { level: 1, name: "Calendar" })).toBeInTheDocument();
    expect(screen.getByText("БЫСТРАЯ ЗАПИСЬ НА ЗВОНОК")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("держит в шапке только логотип и пункт «Записаться»", () => {
    renderApp("/");

    const header = screen.getByRole("banner");
    const links = within(header).getAllByRole("link");
    expect(links.map((link) => link.textContent?.trim())).toEqual(["Calendar", "Записаться"]);
    expect(links[0]).toHaveAttribute("href", "/");
    expect(links[1]).toHaveAttribute("href", "/book");
    expect(
      within(header).queryByRole("link", { name: "Предстоящие записи" }),
    ).not.toBeInTheDocument();
    expect(within(header).queryByRole("link", { name: "Главная" })).not.toBeInTheDocument();

    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByRole("link", { name: "Для владельца" })).toHaveAttribute(
      "href",
      "/owner",
    );
  });
});
