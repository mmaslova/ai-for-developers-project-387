import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "@/App";
import { jsonResponse } from "@/test/http";

function renderBookPage() {
  return render(
    <MemoryRouter initialEntries={["/book"]}>
      <App />
    </MemoryRouter>,
  );
}

const meetingTypes = [
  {
    id: "intro-call",
    name: "Созвон 30 минут",
    description: "Коротко обсудим задачу",
    durationMinutes: 30,
  },
  {
    id: "deep-dive",
    name: "Глубокий разбор",
    description: "Подробно разберём детали",
    durationMinutes: 90,
  },
];

function slotsPayload() {
  return {
    meetingTypeId: "intro-call",
    windowStart: "2026-03-10",
    windowEnd: "2026-03-23",
    timezone: "Europe/Moscow",
    days: [
      {
        date: "2026-03-10",
        slots: [
          {
            startAt: "2026-03-10T09:00:00+03:00",
            endAt: "2026-03-10T09:30:00+03:00",
            status: "available",
          },
          {
            startAt: "2026-03-10T10:00:00+03:00",
            endAt: "2026-03-10T10:30:00+03:00",
            status: "booked",
          },
        ],
      },
      {
        date: "2026-03-11",
        slots: [],
      },
    ],
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Страница записи", () => {
  it("загружает и показывает список типов встреч через SDK", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(meetingTypes));
    vi.stubGlobal("fetch", fetchMock);

    renderBookPage();

    expect(screen.getByRole("status")).toHaveTextContent("Загрузка типов встреч...");
    expect(await screen.findByText("Созвон 30 минут")).toBeInTheDocument();
    expect(screen.getByText("Коротко обсудим задачу")).toBeInTheDocument();
    expect(screen.getByText("30 мин")).toBeInTheDocument();
    expect(screen.getByText("Глубокий разбор")).toBeInTheDocument();
    expect(screen.getByText("Подробно разберём детали")).toBeInTheDocument();
    expect(screen.getByText("90 мин")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("/api/meeting-types");
  });

  it("показывает пустое состояние, когда типов встреч нет", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]));
    vi.stubGlobal("fetch", fetchMock);

    renderBookPage();

    expect(
      await screen.findByText(
        "Пока нет доступных типов встреч. Сначала владелец должен создать тип встречи.",
      ),
    ).toBeInTheDocument();
  });

  it("показывает ошибку загрузки из конверта ошибки API", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        jsonResponse(
          {
            error: {
              code: "internal_error",
              message: "Внутренняя ошибка сервера.",
            },
          },
          500,
        ),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    renderBookPage();

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Внутренняя ошибка сервера.");
    });
  });
});

describe("Выбор типа встречи и слоты", () => {
  it("по умолчанию не выбирает тип встречи и не запрашивает слоты", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(meetingTypes));
    vi.stubGlobal("fetch", fetchMock);

    renderBookPage();

    expect(await screen.findByText("Созвон 30 минут")).toBeInTheDocument();
    expect(
      screen.getByText("Выберите тип встречи, чтобы увидеть доступные слоты."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Загрузка слотов...")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("после выбора типа загружает дни и слоты, занятые слоты недоступны, можно переключить день", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse(meetingTypes));
      }
      if (url.endsWith("/api/meeting-types/intro-call/slots")) {
        return Promise.resolve(jsonResponse(slotsPayload()));
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderBookPage();
    expect(await screen.findByText("Созвон 30 минут")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Созвон 30 минут/ }));

    expect(await screen.findByRole("button", { name: "09:00–09:30" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "10:00–10:30, занято" })).toBeDisabled();

    expect(screen.getByRole("button", { name: /2026-03-10/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: /2026-03-11/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /2026-03-11/ }));
    expect(await screen.findByText("На этот день нет слотов.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "09:00–09:30" })).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/meeting-types/intro-call/slots"),
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("показывает состояние загрузки, пока слоты не получены", async () => {
    let resolveSlots: (response: Response) => void = () => {};
    const slotsPromise = new Promise<Response>((resolve) => {
      resolveSlots = resolve;
    });
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse(meetingTypes));
      }
      if (url.endsWith("/api/meeting-types/intro-call/slots")) {
        return slotsPromise;
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderBookPage();
    expect(await screen.findByText("Созвон 30 минут")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Созвон 30 минут/ }));

    expect(screen.getByRole("status")).toHaveTextContent("Загрузка слотов...");
    resolveSlots(jsonResponse(slotsPayload()));
    expect(await screen.findByRole("button", { name: "09:00–09:30" })).toBeEnabled();
    expect(screen.queryByText("Загрузка слотов...")).not.toBeInTheDocument();
  });

  it("показывает ошибку загрузки слотов", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse(meetingTypes));
      }
      if (url.endsWith("/api/meeting-types/intro-call/slots")) {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "meeting_type_not_found",
                message: "Тип встречи не найден.",
              },
            },
            404,
          ),
        );
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderBookPage();
    expect(await screen.findByText("Созвон 30 минут")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Созвон 30 минут/ }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Тип встречи не найден.");
    });
  });
});

function bookingResponse(overrides: Record<string, unknown> = {}) {
  return {
    id: "booking-1",
    meetingTypeId: "intro-call",
    guestName: "Анна",
    guestEmail: "anna@example.com",
    startAt: "2026-03-10T09:00:00+03:00",
    endAt: "2026-03-10T09:30:00+03:00",
    createdAt: "2026-03-10T08:00:00+03:00",
    ...overrides,
  };
}

async function openGuestForm() {
  renderBookPage();
  expect(await screen.findByText("Созвон 30 минут")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Созвон 30 минут/ }));
  fireEvent.click(await screen.findByRole("button", { name: "09:00–09:30" }));
}

function fillGuestForm(name = "Анна", email = "anna@example.com") {
  fireEvent.change(screen.getByLabelText("Имя"), { target: { value: name } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
}

function fillTopic(topic: string) {
  fireEvent.change(screen.getByLabelText("Тема встречи"), { target: { value: topic } });
}

describe("Создание брони на /book", () => {
  it("отправляет имя и email, блокирует кнопку и показывает подтверждение", async () => {
    let resolveBooking: (response: Response) => void = () => {};
    const bookingPromise = new Promise<Response>((resolve) => {
      resolveBooking = resolve;
    });
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse(meetingTypes));
      }
      if (url.endsWith("/api/meeting-types/intro-call/slots")) {
        return Promise.resolve(jsonResponse(slotsPayload()));
      }
      if (url.endsWith("/api/bookings") && init?.method === "POST") {
        const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
        expect(payload).toEqual({
          meetingTypeId: "intro-call",
          guestName: "Анна",
          guestEmail: "anna@example.com",
          startAt: "2026-03-10T09:00:00+03:00",
        });
        return bookingPromise;
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    await openGuestForm();
    expect(screen.getByRole("heading", { name: "3. Ваши данные" })).toBeInTheDocument();
    expect(screen.getByText(/09:00–09:30 \(Москва\)/)).toBeInTheDocument();
    fillGuestForm();
    fireEvent.click(screen.getByRole("button", { name: "Записаться" }));

    const submitButton = screen.getByRole("button", { name: "Отправка..." });
    expect(submitButton).toBeDisabled();
    resolveBooking(jsonResponse(bookingResponse(), 201));

    expect(await screen.findByText("Вы записаны")).toBeInTheDocument();
    expect(screen.getByText(/Тип встречи:/)).toHaveTextContent("Созвон 30 минут");
    expect(screen.getByText(/10 марта 2026/)).toBeInTheDocument();
    expect(screen.getByText(/09:00–09:30/)).toBeInTheDocument();
    expect(screen.getByText(/Анна \(anna@example.com\)/)).toBeInTheDocument();
    expect(screen.queryByText(/Тема встречи:/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Записаться" })).not.toBeInTheDocument();
  });

  it("показывает необязательное поле «Тема встречи» без атрибута required", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse(meetingTypes));
      }
      if (url.endsWith("/api/meeting-types/intro-call/slots")) {
        return Promise.resolve(jsonResponse(slotsPayload()));
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    await openGuestForm();

    const topicField = screen.getByLabelText("Тема встречи");
    expect(topicField).toBeInTheDocument();
    expect(topicField.tagName).toBe("INPUT");
    expect(topicField).not.toHaveAttribute("required");
    expect(screen.getByText("необязательно")).toBeInTheDocument();
  });

  it("отправляет тему как введено и показывает тему из ответа сервера", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse(meetingTypes));
      }
      if (url.endsWith("/api/meeting-types/intro-call/slots")) {
        return Promise.resolve(jsonResponse(slotsPayload()));
      }
      if (url.endsWith("/api/bookings") && init?.method === "POST") {
        const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
        expect(payload).toEqual({
          meetingTypeId: "intro-call",
          guestName: "Анна",
          guestEmail: "anna@example.com",
          topic: "  Обсудить проект  ",
          startAt: "2026-03-10T09:00:00+03:00",
        });
        return Promise.resolve(jsonResponse(bookingResponse({ topic: "Обсудить проект" }), 201));
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    await openGuestForm();
    fillGuestForm();
    fillTopic("  Обсудить проект  ");
    fireEvent.click(screen.getByRole("button", { name: "Записаться" }));

    expect(await screen.findByText("Вы записаны")).toBeInTheDocument();
    expect(screen.getByText(/Тема встречи:/)).toHaveTextContent("Тема встречи: Обсудить проект");
  });

  it("отправляет пробельную тему без нормализации и не показывает её, если сервер не вернул topic", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse(meetingTypes));
      }
      if (url.endsWith("/api/meeting-types/intro-call/slots")) {
        return Promise.resolve(jsonResponse(slotsPayload()));
      }
      if (url.endsWith("/api/bookings") && init?.method === "POST") {
        const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
        expect(payload).toEqual({
          meetingTypeId: "intro-call",
          guestName: "Анна",
          guestEmail: "anna@example.com",
          topic: "   ",
          startAt: "2026-03-10T09:00:00+03:00",
        });
        return Promise.resolve(jsonResponse(bookingResponse(), 201));
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    await openGuestForm();
    fillGuestForm();
    fillTopic("   ");
    fireEvent.click(screen.getByRole("button", { name: "Записаться" }));

    expect(await screen.findByText("Вы записаны")).toBeInTheDocument();
    expect(screen.queryByText(/Тема встречи:/)).not.toBeInTheDocument();
  });

  it("показывает fieldErrors.topic и сохраняет введённые данные формы", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse(meetingTypes));
      }
      if (url.endsWith("/api/meeting-types/intro-call/slots")) {
        return Promise.resolve(jsonResponse(slotsPayload()));
      }
      if (url.endsWith("/api/bookings") && init?.method === "POST") {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "validation_error",
                message: "Проверьте заполнение полей.",
                fieldErrors: {
                  topic: "Тема встречи должна быть не длиннее 200 символов.",
                },
              },
            },
            400,
          ),
        );
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    await openGuestForm();
    fillGuestForm("Анна", "anna@example.com");
    fillTopic("Очень длинная тема");
    fireEvent.click(screen.getByRole("button", { name: "Записаться" }));

    expect(
      await screen.findByText("Тема встречи должна быть не длиннее 200 символов."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Имя")).toHaveValue("Анна");
    expect(screen.getByLabelText("Email")).toHaveValue("anna@example.com");
    expect(screen.getByLabelText("Тема встречи")).toHaveValue("Очень длинная тема");
    expect(screen.getByLabelText("Тема встречи")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Записаться" })).toBeEnabled();
    expect(screen.getByRole("alert")).toHaveTextContent("Проверьте заполнение полей.");
  });

  it("сбрасывает тему при смене типа встречи", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse(meetingTypes));
      }
      if (url.endsWith("/api/meeting-types/intro-call/slots")) {
        return Promise.resolve(jsonResponse(slotsPayload()));
      }
      if (url.endsWith("/api/meeting-types/deep-dive/slots")) {
        return Promise.resolve(jsonResponse({ ...slotsPayload(), meetingTypeId: "deep-dive" }));
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    await openGuestForm();
    fillTopic("Тема от прошлой попытки");

    fireEvent.click(screen.getByRole("button", { name: /Глубокий разбор/ }));
    fireEvent.click(await screen.findByRole("button", { name: "09:00–09:30" }));

    expect(screen.getByLabelText("Тема встречи")).toHaveValue("");
  });

  it("сбрасывает тему при выборе другого слота", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse(meetingTypes));
      }
      if (url.endsWith("/api/meeting-types/intro-call/slots")) {
        const payload = slotsPayload();
        payload.days[0].slots.push({
          startAt: "2026-03-10T11:00:00+03:00",
          endAt: "2026-03-10T11:30:00+03:00",
          status: "available",
        });
        return Promise.resolve(jsonResponse(payload));
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    await openGuestForm();
    fillTopic("Тема от прошлой попытки");

    fireEvent.click(screen.getByRole("button", { name: "11:00–11:30" }));

    expect(screen.getByLabelText("Тема встречи")).toHaveValue("");
  });

  it("показывает fieldErrors под полями гостя", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse(meetingTypes));
      }
      if (url.endsWith("/api/meeting-types/intro-call/slots")) {
        return Promise.resolve(jsonResponse(slotsPayload()));
      }
      if (url.endsWith("/api/bookings") && init?.method === "POST") {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "validation_error",
                message: "Проверьте заполнение полей.",
                fieldErrors: {
                  guestName: "Укажите имя гостя.",
                  guestEmail: "Укажите корректный email (например, name@example.com).",
                },
              },
            },
            400,
          ),
        );
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    await openGuestForm();
    fillGuestForm();
    fireEvent.click(screen.getByRole("button", { name: "Записаться" }));

    expect(await screen.findByText("Укажите имя гостя.")).toBeInTheDocument();
    expect(
      screen.getByText("Укажите корректный email (например, name@example.com)."),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Проверьте заполнение полей.");
    expect(screen.getByLabelText("Имя")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Записаться" })).toBeEnabled();
  });

  it("при конфликте 409 показывает сообщение и обновляет доступность слотов", async () => {
    let slotsCalls = 0;
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/meeting-types")) {
        return Promise.resolve(jsonResponse(meetingTypes));
      }
      if (url.endsWith("/api/meeting-types/intro-call/slots")) {
        slotsCalls++;
        const payload = slotsPayload();
        if (slotsCalls > 1) {
          payload.days[0].slots[0].status = "booked";
        }
        return Promise.resolve(jsonResponse(payload));
      }
      if (url.endsWith("/api/bookings") && init?.method === "POST") {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "slot_conflict",
                message: "Это время уже занято. Выберите другой слот.",
              },
            },
            409,
          ),
        );
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    await openGuestForm();
    fillGuestForm();
    fireEvent.click(screen.getByRole("button", { name: "Записаться" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Это время уже занято. Выберите другой слот.",
      );
    });
    expect(await screen.findByRole("button", { name: "09:00–09:30, занято" })).toBeDisabled();
    expect(screen.queryByRole("heading", { name: "3. Ваши данные" })).not.toBeInTheDocument();
    expect(slotsCalls).toBe(2);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Это время уже занято. Выберите другой слот.",
    );
  });
});
