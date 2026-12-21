import { useEffect, useRef, useState } from "react";

import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import {
  formatCalendarDay,
  formatDayLabel,
  formatMoscowDate,
  formatMoscowTime,
} from "@/lib/format";
import {
  pillClass,
  softAlertErrorClass as alertErrorClass,
  softCardClass,
  softStepCardClass as cardClass,
} from "@/lib/styles";
import type { Booking, MeetingType, Slot, SlotAvailability } from "@/types";

type BookingConfirmation = {
  booking: Booking;
  meetingTypeName: string;
};

const stepNumberClass =
  "absolute left-5 top-5 grid size-6 place-items-center rounded-full bg-[#fff7ed] text-[11px] font-extrabold text-[#ea580c] sm:left-6 sm:top-6";

export function BookPage() {
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>([]);
  const [loadingTypes, setLoadingTypes] = useState(true);
  const [typesError, setTypesError] = useState<string | null>(null);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [availability, setAvailability] = useState<SlotAvailability | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestTopic, setGuestTopic] = useState("");
  const [guestFieldErrors, setGuestFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  const slotsRequestRef = useRef(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoadingTypes(true);
      setTypesError(null);
      try {
        const types = await api.listMeetingTypes();
        if (cancelled) return;
        setMeetingTypes(types);
      } catch (err) {
        if (cancelled) return;
        setTypesError(err instanceof Error ? err.message : "Не удалось загрузить типы встреч");
      } finally {
        if (!cancelled) setLoadingTypes(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function loadSlots(meetingTypeId: string, preferredDate?: string | null) {
    const requestId = slotsRequestRef.current + 1;
    slotsRequestRef.current = requestId;
    setLoadingSlots(true);
    setSlotsError(null);
    try {
      const data = await api.getMeetingTypeSlots(meetingTypeId);
      if (slotsRequestRef.current !== requestId) return;
      setAvailability(data);
      if (preferredDate && data.days.some((day) => day.date === preferredDate)) {
        setSelectedDate(preferredDate);
      } else {
        const firstAvailableDay = data.days.find((day) =>
          day.slots.some((slot) => slot.status === "available"),
        );
        setSelectedDate(firstAvailableDay?.date ?? data.days[0]?.date ?? null);
      }
    } catch (err) {
      if (slotsRequestRef.current !== requestId) return;
      setAvailability(null);
      setSelectedDate(null);
      setSlotsError(err instanceof Error ? err.message : "Не удалось загрузить слоты");
    } finally {
      if (slotsRequestRef.current === requestId) setLoadingSlots(false);
    }
  }

  function handleSelectType(meetingTypeId: string) {
    setSelectedTypeId(meetingTypeId);
    setAvailability(null);
    setSelectedDate(null);
    setSelectedSlot(null);
    setGuestTopic("");
    setFormError(null);
    setGuestFieldErrors({});
    setConfirmation(null);
    setSlotsError(null);
    void loadSlots(meetingTypeId);
  }

  function handleSelectSlot(slot: Slot) {
    setSelectedSlot(slot);
    setGuestTopic("");
    setFormError(null);
    setGuestFieldErrors({});
  }

  async function handleCreateBooking(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedTypeId || !selectedSlot) return;

    setSubmitting(true);
    setFormError(null);
    setGuestFieldErrors({});
    try {
      const topic = guestTopic.trim();
      const booking = await api.createBooking({
        meetingTypeId: selectedTypeId,
        guestName,
        guestEmail,
        ...(topic ? { topic } : {}),
        startAt: selectedSlot.startAt,
      });
      const meetingType = meetingTypes.find((item) => item.id === selectedTypeId);
      setConfirmation({
        booking,
        meetingTypeName: meetingType?.name ?? selectedTypeId,
      });
      setSelectedSlot(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setGuestFieldErrors(err.fieldErrors ?? {});
        const startAtError = err.fieldErrors?.startAt ?? err.fieldErrors?.meetingTypeId;
        setFormError(startAtError ?? err.message);
        if (err.code === "slot_conflict") {
          setSelectedSlot(null);
          await loadSlots(selectedTypeId, selectedDate);
        }
      } else {
        setFormError(err instanceof Error ? err.message : "Не удалось создать бронь");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const selectedDay =
    availability?.days.find((day) => day.date === selectedDate) ?? availability?.days[0] ?? null;
  const selectedMeetingType = meetingTypes.find((item) => item.id === selectedTypeId) ?? null;

  return (
    <PageContainer className="space-y-4">
      <div className="mb-2 space-y-1.5">
        <h1 className="text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#172033]">
          Запись на звонок
        </h1>
        <p className="max-w-xl text-sm text-[#64748b]">
          Выберите подходящий тип встречи. Регистрация не требуется.
        </p>
      </div>

      <div className="grid gap-4">
        <section aria-labelledby="meeting-type-heading" className={cardClass}>
          <span aria-hidden="true" className={stepNumberClass}>
            1
          </span>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2
                id="meeting-type-heading"
                className="text-[17px] font-extrabold leading-tight tracking-[-0.02em] text-[#172033]"
              >
                1. Выберите тип встречи
              </h2>
              <p className="mt-0.5 text-[11px] text-[#64748b]">
                Длительность слота равна длительности типа встречи.
              </p>
            </div>
            <span className={`${pillClass} border-[#fed7aa] bg-[#fff7ed] text-[#c2410c]`}>
              шаг 1 из 3
            </span>
          </div>

          <div className="mt-4">
            {loadingTypes ? (
              <p role="status" className="text-sm text-[#64748b]">
                Загрузка типов встреч...
              </p>
            ) : typesError ? (
              <div role="alert" className={alertErrorClass}>
                {typesError}
              </div>
            ) : meetingTypes.length === 0 ? (
              <p className="rounded-[14px] border border-[#e6edf8] bg-[#fbfcff] p-4 text-sm text-[#64748b]">
                Пока нет доступных типов встреч. Сначала владелец должен создать тип встречи.
              </p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {meetingTypes.map((meetingType) => {
                  const isSelected = meetingType.id === selectedTypeId;
                  return (
                    <li key={meetingType.id}>
                      <button
                        type="button"
                        className="h-full w-full text-left"
                        aria-pressed={isSelected}
                        onClick={() => handleSelectType(meetingType.id)}
                      >
                        <div
                          className={
                            isSelected
                              ? "flex h-full flex-col rounded-[18px] border border-[#fb923c] bg-[#fff9f4] p-3.5 shadow-[0_0_0_3px_rgba(251,146,60,0.12)] transition-colors"
                              : "flex h-full flex-col rounded-[18px] border border-[#e6edf8] bg-[#fbfcff] p-3.5 transition-colors hover:border-orange-300"
                          }
                        >
                          <h3 className="text-sm font-extrabold tracking-[-0.01em] text-[#172033]">
                            {meetingType.name}
                          </h3>
                          <p className="mt-1 flex-1 text-[11px] text-[#64748b]">
                            {meetingType.description}
                          </p>
                          <span
                            className={`${pillClass} mt-2 w-fit ${
                              isSelected
                                ? "border-[#fed7aa] bg-[#fff7ed] text-[#c2410c]"
                                : "border-[#e2e8f0] bg-[#f1f5f9] text-[#475569]"
                            }`}
                          >
                            {meetingType.durationMinutes} мин
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {confirmation ? (
          <section role="status" aria-labelledby="confirmation-heading" className={softCardClass}>
            <h2
              id="confirmation-heading"
              className="text-[17px] font-extrabold tracking-[-0.02em] text-[#172033]"
            >
              Вы записаны
            </h2>
            <div className="mt-3 space-y-1.5 rounded-[14px] border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-3 text-sm text-[#065f46]">
              <p>
                Тип встречи: <span className="font-semibold">{confirmation.meetingTypeName}</span>
              </p>
              <p>
                Время:{" "}
                <span className="font-semibold">
                  {formatMoscowDate(confirmation.booking.startAt)},{" "}
                  {formatMoscowTime(confirmation.booking.startAt)}–
                  {formatMoscowTime(confirmation.booking.endAt)}
                </span>{" "}
                (Москва)
              </p>
              <p>
                Гость:{" "}
                <span className="font-semibold">
                  {confirmation.booking.guestName} ({confirmation.booking.guestEmail})
                </span>
              </p>
              {confirmation.booking.topic?.trim() ? (
                <p>
                  Тема встречи:{" "}
                  <span className="font-semibold">{confirmation.booking.topic.trim()}</span>
                </p>
              ) : null}
            </div>
          </section>
        ) : (
          <>
            <section aria-labelledby="slots-heading" className={cardClass}>
              <span aria-hidden="true" className={stepNumberClass}>
                2
              </span>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2
                    id="slots-heading"
                    className="text-[17px] font-extrabold leading-tight tracking-[-0.02em] text-[#172033]"
                  >
                    2. Выберите день и время
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#64748b]">
                    Окно записи: ближайшие 14 дней, 09:00–18:00 МСК.
                  </p>
                </div>
                {availability ? (
                  <span className={`${pillClass} border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]`}>
                    {availability.days.length} дней
                  </span>
                ) : null}
              </div>

              {formError ? (
                <div role="alert" className={`${alertErrorClass} mt-4`}>
                  {formError}
                </div>
              ) : null}

              <div className="mt-4">
                {!selectedTypeId ? (
                  <p className="rounded-[14px] border border-[#e6edf8] bg-[#fbfcff] p-4 text-sm text-[#64748b]">
                    Выберите тип встречи, чтобы увидеть доступные слоты.
                  </p>
                ) : loadingSlots ? (
                  <p role="status" className="text-sm text-[#64748b]">
                    Загрузка слотов...
                  </p>
                ) : slotsError ? (
                  <div role="alert" className={alertErrorClass}>
                    {slotsError}
                  </div>
                ) : availability ? (
                  <div className="grid gap-4 md:grid-cols-[1.1fr_0.9fr]">
                    <div className="grid grid-cols-7 gap-1.5 self-start">
                      {availability.days.map((day) => {
                        const isSelected = day.date === selectedDay?.date;
                        const calendarDay = formatCalendarDay(day.date);
                        return (
                          <button
                            key={day.date}
                            type="button"
                            aria-label={`${day.date}: ${formatDayLabel(day.date)}`}
                            aria-pressed={isSelected}
                            onClick={() => {
                              setSelectedDate(day.date);
                              setSelectedSlot(null);
                            }}
                            className={
                              isSelected
                                ? "rounded-[14px] border border-[#f97316] bg-gradient-to-br from-[#fb923c] to-[#f97316] px-1 py-2 text-center text-[11px] font-semibold text-white shadow-[0_6px_14px_rgba(249,115,22,0.25)]"
                                : "rounded-[14px] border border-[#e7ecf5] bg-[#fbfcff] px-1 py-2 text-center text-[11px] font-semibold text-[#172033] transition-colors hover:border-orange-300"
                            }
                          >
                            <span className="block text-[11px] font-semibold">
                              {calendarDay.weekday}
                            </span>
                            <span className="block text-[11px] font-extrabold">
                              {calendarDay.day}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-2.5">
                      {selectedDay ? (
                        <>
                          <h3 className="text-[13px] font-extrabold text-[#172033]">
                            Слоты на {formatDayLabel(selectedDay.date)}
                          </h3>
                          {selectedDay.slots.length === 0 ? (
                            <p className="rounded-[14px] border border-[#e6edf8] bg-[#fbfcff] p-3 text-xs text-[#64748b]">
                              На этот день нет слотов.
                            </p>
                          ) : (
                            <ul className="grid grid-cols-2 gap-1.5">
                              {selectedDay.slots.map((slot) => {
                                const booked = slot.status === "booked";
                                const isSelected = selectedSlot?.startAt === slot.startAt;
                                return (
                                  <li key={slot.startAt}>
                                    <button
                                      type="button"
                                      disabled={booked || submitting}
                                      aria-label={`${formatMoscowTime(slot.startAt)}–${formatMoscowTime(slot.endAt)}${booked ? ", занято" : ""}`}
                                      aria-pressed={isSelected}
                                      onClick={() => handleSelectSlot(slot)}
                                      className={
                                        booked
                                          ? "w-full cursor-not-allowed rounded-full border border-[#e7ecf5] bg-[#f3f5f9] px-2 py-2 text-center text-[11px] font-medium text-[#a3afc2] line-through"
                                          : isSelected
                                            ? "w-full rounded-full border border-[#f97316] bg-[#fff7ed] px-2 py-2 text-center text-[11px] font-bold text-[#c2410c]"
                                            : "w-full rounded-full border border-[#e7ecf5] bg-[#fbfcff] px-2 py-2 text-center text-[11px] font-bold text-[#172033] transition-colors hover:border-orange-300"
                                      }
                                    >
                                      {formatMoscowTime(slot.startAt)}–
                                      {formatMoscowTime(slot.endAt)}
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            </section>

            {selectedSlot ? (
              <section aria-labelledby="guest-heading" className={cardClass}>
                <span aria-hidden="true" className={stepNumberClass}>
                  3
                </span>
                <h3
                  id="guest-heading"
                  className="text-[17px] font-extrabold leading-tight tracking-[-0.02em] text-[#172033]"
                >
                  3. Ваши данные
                </h3>
                <p className="mt-0.5 text-[11px] text-[#64748b]">
                  {selectedDay ? `${formatDayLabel(selectedDay.date)}, ` : ""}
                  {formatMoscowTime(selectedSlot.startAt)}–{formatMoscowTime(selectedSlot.endAt)}{" "}
                  (Москва)
                </p>
                <form className="mt-3.5 space-y-3" onSubmit={handleCreateBooking}>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="guest-name">Имя</Label>
                      <Input
                        id="guest-name"
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="Анна"
                        aria-invalid={Boolean(guestFieldErrors.guestName)}
                        aria-describedby={
                          guestFieldErrors.guestName ? "guest-name-error" : undefined
                        }
                        disabled={submitting}
                        required
                      />
                      {guestFieldErrors.guestName ? (
                        <p id="guest-name-error" className="text-[11px] text-[#991b1b]">
                          {guestFieldErrors.guestName}
                        </p>
                      ) : null}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="guest-email">Email</Label>
                      <Input
                        id="guest-email"
                        type="email"
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        placeholder="guest@example.com"
                        aria-invalid={Boolean(guestFieldErrors.guestEmail)}
                        aria-describedby={
                          guestFieldErrors.guestEmail ? "guest-email-error" : undefined
                        }
                        disabled={submitting}
                        required
                      />
                      {guestFieldErrors.guestEmail ? (
                        <p id="guest-email-error" className="text-[11px] text-[#991b1b]">
                          {guestFieldErrors.guestEmail}
                        </p>
                      ) : null}
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="guest-topic">Тема встречи</Label>
                        <span className="text-[11px] text-[#64748b]">необязательно</span>
                      </div>
                      <Input
                        id="guest-topic"
                        value={guestTopic}
                        onChange={(e) => setGuestTopic(e.target.value)}
                        placeholder="Например, обсудить проект"
                        aria-invalid={Boolean(guestFieldErrors.topic)}
                        aria-describedby={guestFieldErrors.topic ? "guest-topic-error" : undefined}
                        disabled={submitting}
                      />
                      {guestFieldErrors.topic ? (
                        <p id="guest-topic-error" className="text-[11px] text-[#991b1b]">
                          {guestFieldErrors.topic}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-[11px] text-[#64748b]">
                      {formatMoscowTime(selectedSlot.startAt)}–
                      {formatMoscowTime(selectedSlot.endAt)} ·{" "}
                      {selectedMeetingType?.name ?? selectedTypeId}
                      {selectedDay ? ` · ${formatDayLabel(selectedDay.date)}` : ""}
                    </span>
                    <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                      {submitting ? "Отправка..." : "Записаться"}
                    </Button>
                  </div>
                </form>
              </section>
            ) : null}
          </>
        )}
      </div>
    </PageContainer>
  );
}
