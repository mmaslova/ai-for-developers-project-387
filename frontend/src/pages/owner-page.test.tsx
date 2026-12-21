import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "@/App";
import { jsonResponse } from "@/test/http";

function renderOwnerPage() {
  return render(
    <MemoryRouter initialEntries={["/owner"]}>
      <App />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Страница владельца", () => {
  it("отправляет id и обновляет список после успешного создания", async () => {
    let created = false;
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/owner/bookings")) {
        return Promise.resolve(jsonResponse([]));
      }
      if (url.endsWith("/api/meeting-types") && init?.method === "POST") {
        const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
        expect(payload).toEqual({
          id: "intro-call",
          name: "Знакомство",
          description: "Короткий звонок",
          durationMinutes: 30,
        });
        created = true;
        return Promise.resolve(
          jsonResponse(
            {
              id: "intro-call",
              name: "Знакомство",
              description: "Короткий звонок",
              durationMinutes: 30,
            },
            201,
          ),
        );
      }
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(
          jsonResponse(
            created
              ? [
                  {
                    id: "intro-call",
                    name: "Знакомство",
                    description: "Короткий звонок",
                    durationMinutes: 30,
                  },
                ]
              : [],
          ),
        );
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderOwnerPage();

    expect(await screen.findByText("Пока нет типов встреч.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Идентификатор"), {
      target: { value: "intro-call" },
    });
    fireEvent.change(screen.getByLabelText("Название"), {
      target: { value: "Знакомство" },
    });
    fireEvent.change(screen.getByLabelText("Описание"), {
      target: { value: "Короткий звонок" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Создать тип встречи" }));

    expect(await screen.findByText(/intro-call/)).toBeInTheDocument();
    expect(screen.getByText("Знакомство")).toBeInTheDocument();
    expect(screen.queryByText("Пока нет типов встреч.")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Идентификатор")).toHaveValue("");
    expect(screen.queryByRole("button", { name: /редакт|удал/i })).not.toBeInTheDocument();
  });

  it("показывает ошибки валидации сервера под соответствующими полями", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/owner/bookings")) {
        return Promise.resolve(jsonResponse([]));
      }
      if (url.endsWith("/api/meeting-types") && init?.method === "POST") {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "validation_error",
                message: "Проверьте заполнение полей.",
                fieldErrors: {
                  id: "Идентификатор: латинские буквы, цифры, «-» или «_».",
                  name: "Укажите название типа встречи.",
                  description: "Укажите описание типа встречи.",
                  durationMinutes: "Длительность должна быть не больше 540 минут.",
                },
              },
            },
            400,
          ),
        );
      }
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse([]));
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderOwnerPage();
    expect(await screen.findByText("Пока нет типов встреч.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Идентификатор"), { target: { value: "bad id" } });
    fireEvent.change(screen.getByLabelText("Название"), { target: { value: "Имя" } });
    fireEvent.change(screen.getByLabelText("Описание"), { target: { value: "Описание" } });
    fireEvent.change(screen.getByLabelText("Длительность (минуты)"), {
      target: { value: "541" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Создать тип встречи" }));

    expect(
      await screen.findByText("Идентификатор: латинские буквы, цифры, «-» или «_»."),
    ).toBeInTheDocument();
    expect(screen.getByText("Укажите название типа встречи.")).toBeInTheDocument();
    expect(screen.getByText("Укажите описание типа встречи.")).toBeInTheDocument();
    expect(screen.getByText("Длительность должна быть не больше 540 минут.")).toBeInTheDocument();
    expect(screen.getByLabelText("Идентификатор")).toHaveAttribute("aria-invalid", "true");
  });

  it("показывает полный список предстоящих записей из GET /owner/bookings", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(
          jsonResponse([
            {
              id: "deep-dive",
              name: "Глубокий разбор",
              description: "Подробно разберём детали",
              durationMinutes: 60,
            },
          ]),
        );
      }
      if (url.endsWith("/api/owner/bookings")) {
        return Promise.resolve(
          jsonResponse([
            {
              id: "booking-1",
              meetingTypeId: "deep-dive",
              meetingTypeName: "Глубокий разбор",
              durationMinutes: 60,
              guestName: "Анна",
              guestEmail: "anna@example.com",
              startAt: "2026-03-11T10:00:00+03:00",
              endAt: "2026-03-11T11:00:00+03:00",
              createdAt: "2026-03-10T08:30:00+03:00",
            },
            {
              id: "booking-2",
              meetingTypeId: "deep-dive",
              meetingTypeName: "Глубокий разбор",
              durationMinutes: 60,
              guestName: "Борис",
              guestEmail: "boris@example.com",
              startAt: "2026-03-12T14:00:00+03:00",
              endAt: "2026-03-12T15:00:00+03:00",
              createdAt: "2026-03-10T09:00:00+03:00",
            },
          ]),
        );
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderOwnerPage();

    expect(await screen.findByText("Гость: Анна (anna@example.com)")).toBeInTheDocument();
    expect(screen.getByText("Гость: Борис (boris@example.com)")).toBeInTheDocument();
    expect(screen.queryByText("Пока нет записей.")).not.toBeInTheDocument();
    expect(screen.getAllByText("Глубокий разбор")).toHaveLength(3);
    expect(screen.getAllByText("60 мин").length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/Тема встречи:/)).not.toBeInTheDocument();

    const starts = screen.getAllByText(/^Начало:/);
    expect(starts[0]).toHaveTextContent("11 мар. 2026 г., 10:00");
    expect(starts[1]).toHaveTextContent("12 мар. 2026 г., 14:00");
    expect(screen.getAllByText(/^Окончание:/)[0]).toHaveTextContent("11 мар. 2026 г., 11:00");
    expect(screen.getAllByText(/^Создана:/)[0]).toHaveTextContent("10 мар. 2026 г., 08:30");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/owner/bookings"),
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("показывает тему встречи в карточке предстоящей брони", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse([]));
      }
      if (url.endsWith("/api/owner/bookings")) {
        return Promise.resolve(
          jsonResponse([
            {
              id: "booking-with-topic",
              meetingTypeId: "intro-call",
              meetingTypeName: "Знакомство",
              durationMinutes: 30,
              guestName: "Анна",
              guestEmail: "anna@example.com",
              topic: "Обсудить проект",
              startAt: "2026-03-11T10:00:00+03:00",
              endAt: "2026-03-11T10:30:00+03:00",
              createdAt: "2026-03-10T08:30:00+03:00",
            },
          ]),
        );
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderOwnerPage();

    expect(await screen.findByText("Гость: Анна (anna@example.com)")).toBeInTheDocument();
    expect(screen.getByText(/Тема встречи:/)).toHaveTextContent("Тема встречи: Обсудить проект");
    expect(screen.getByText(/^Начало:/)).toHaveTextContent("11 мар. 2026 г., 10:00");
  });

  it("показывает состояния загрузки, пустоты и ошибки списка записей", async () => {
    let resolveBookings: (response: Response) => void = () => {};
    const bookingsPromise = new Promise<Response>((resolve) => {
      resolveBookings = resolve;
    });
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse([]));
      }
      if (url.endsWith("/api/owner/bookings")) {
        return bookingsPromise;
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderOwnerPage();
    expect(screen.getByText("Загрузка записей...")).toBeInTheDocument();
    resolveBookings(jsonResponse([]));

    expect(await screen.findByText("Пока нет записей.")).toBeInTheDocument();
    expect(screen.queryByText("Загрузка записей...")).not.toBeInTheDocument();
  });

  it("показывает ошибку загрузки записей, не скрывая список типов встреч", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse([]));
      }
      if (url.endsWith("/api/owner/bookings")) {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "internal_error",
                message: "Внутренняя ошибка сервера.",
              },
            },
            500,
          ),
        );
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderOwnerPage();

    expect(await screen.findByText("Внутренняя ошибка сервера.")).toBeInTheDocument();
    expect(screen.getByText("Пока нет типов встреч.")).toBeInTheDocument();
    expect(screen.queryByText("Пока нет записей.")).not.toBeInTheDocument();
  });

  it("показывает ошибку дубликата id под полем id", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/owner/bookings")) {
        return Promise.resolve(jsonResponse([]));
      }
      if (url.endsWith("/api/meeting-types") && init?.method === "POST") {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "meeting_type_exists",
                message: "Тип встречи с таким идентификатором уже существует.",
                fieldErrors: { id: "Такой идентификатор уже занят." },
              },
            },
            409,
          ),
        );
      }
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse([]));
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderOwnerPage();
    expect(await screen.findByText("Пока нет типов встреч.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Идентификатор"), {
      target: { value: "intro-call" },
    });
    fireEvent.change(screen.getByLabelText("Название"), { target: { value: "Имя" } });
    fireEvent.change(screen.getByLabelText("Описание"), { target: { value: "Описание" } });
    fireEvent.click(screen.getByRole("button", { name: "Создать тип встречи" }));

    await waitFor(() => {
      expect(screen.getByText("Такой идентификатор уже занят.")).toBeInTheDocument();
    });
    expect(
      screen.getByText("Тип встречи с таким идентификатором уже существует."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Идентификатор")).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByText("Пока нет типов встреч.")).toBeInTheDocument();
  });

  it("отправляет id без обрезки, чтобы пробелы проверял сервер", async () => {
    let sentId: unknown;
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/owner/bookings")) {
        return Promise.resolve(jsonResponse([]));
      }
      if (url.endsWith("/api/meeting-types") && init?.method === "POST") {
        const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
        sentId = payload.id;
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "validation_error",
                message: "Проверьте заполнение полей.",
                fieldErrors: { id: "Идентификатор не должен содержать пробелы." },
              },
            },
            400,
          ),
        );
      }
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse([]));
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderOwnerPage();
    expect(await screen.findByText("Пока нет типов встреч.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Идентификатор"), { target: { value: " bad id " } });
    fireEvent.change(screen.getByLabelText("Название"), { target: { value: "Имя" } });
    fireEvent.change(screen.getByLabelText("Описание"), { target: { value: "Описание" } });
    fireEvent.click(screen.getByRole("button", { name: "Создать тип встречи" }));

    expect(
      await screen.findByText("Идентификатор не должен содержать пробелы."),
    ).toBeInTheDocument();
    expect(sentId).toBe(" bad id ");
  });
});
