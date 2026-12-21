import { useEffect, useState } from "react";
import { CalendarPlus2, RefreshCw } from "lucide-react";

import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import { formatMoscowDateTime } from "@/lib/format";
import {
  pillClass,
  softAlertErrorClass as alertErrorClass,
  softCardClass as cardClass,
} from "@/lib/styles";
import type { MeetingType, OwnerBooking } from "@/types";

const emptyForm = {
  id: "",
  name: "",
  description: "",
  durationMinutes: "30",
};

const fieldErrorClass = "text-[11px] text-[#991b1b]";

export function OwnerPage() {
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>([]);
  const [bookings, setBookings] = useState<OwnerBooking[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loadingTypes, setLoadingTypes] = useState(true);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [typesError, setTypesError] = useState<string | null>(null);
  const [bookingsError, setBookingsError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [reloadNonce, setReloadNonce] = useState(0);

  function updateField(field: keyof typeof emptyForm, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!(field in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function reload() {
    setLoadingTypes(true);
    setTypesError(null);
    setLoadingBookings(true);
    setBookingsError(null);
    setReloadNonce((nonce) => nonce + 1);
  }

  useEffect(() => {
    let cancelled = false;

    async function loadTypes() {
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

    async function loadBookings() {
      try {
        const upcoming = await api.listOwnerBookings();
        if (cancelled) return;
        setBookings(upcoming);
      } catch (err) {
        if (cancelled) return;
        setBookingsError(err instanceof Error ? err.message : "Не удалось загрузить записи");
      } finally {
        if (!cancelled) setLoadingBookings(false);
      }
    }

    void loadTypes();
    void loadBookings();
    return () => {
      cancelled = true;
    };
  }, [reloadNonce]);

  async function handleCreateMeetingType(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});
    try {
      await api.createMeetingType({
        id: form.id,
        name: form.name,
        description: form.description,
        durationMinutes: Number(form.durationMinutes),
      });
      setForm(emptyForm);
      reload();
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors ?? {});
      }
      setError(err instanceof Error ? err.message : "Не удалось создать тип встречи");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageContainer className="space-y-4">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#172033]">
            Владелец календаря
          </h1>
          <p className="max-w-xl text-sm text-[#64748b]">
            Создавайте типы встреч и просматривайте предстоящие записи.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="#owner-bookings"
            className="rounded-full px-2 py-1 text-xs font-semibold text-[#c2410c] underline-offset-4 hover:underline"
          >
            Предстоящие записи
          </a>
          <Button
            variant="outline"
            size="sm"
            onClick={reload}
            disabled={loadingTypes || loadingBookings}
          >
            <RefreshCw className="size-4" />
            Обновить
          </Button>
        </div>
      </div>

      {error ? (
        <div role="alert" className={alertErrorClass}>
          {error}
        </div>
      ) : null}

      <div className="grid gap-4">
        <section aria-labelledby="new-meeting-type-heading" className={cardClass}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2
                id="new-meeting-type-heading"
                className="text-[17px] font-extrabold leading-tight tracking-[-0.02em] text-[#172033]"
              >
                Новый тип встречи
              </h2>
              <p className="mt-0.5 text-[11px] text-[#64748b]">
                Название, описание и длительность слота.
              </p>
            </div>
            <span className={`${pillClass} border-[#fed7aa] bg-[#fff7ed] text-[#c2410c]`}>
              + создать
            </span>
          </div>

          <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={handleCreateMeetingType}>
            <div className="space-y-1.5">
              <Label htmlFor="id">Идентификатор</Label>
              <Input
                id="id"
                value={form.id}
                onChange={(e) => updateField("id", e.target.value)}
                placeholder="intro-call"
                aria-invalid={Boolean(fieldErrors.id)}
                aria-describedby={fieldErrors.id ? "id-error" : undefined}
                required
              />
              {fieldErrors.id ? (
                <p id="id-error" className={fieldErrorClass}>
                  {fieldErrors.id}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="name">Название</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="Созвон на 30 минут"
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? "name-error" : undefined}
                required
              />
              {fieldErrors.name ? (
                <p id="name-error" className={fieldErrorClass}>
                  {fieldErrors.name}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="description">Описание</Label>
              <Textarea
                id="description"
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                placeholder="Коротко о формате встречи"
                aria-invalid={Boolean(fieldErrors.description)}
                aria-describedby={fieldErrors.description ? "description-error" : undefined}
                required
              />
              {fieldErrors.description ? (
                <p id="description-error" className={fieldErrorClass}>
                  {fieldErrors.description}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="duration">Длительность (минуты)</Label>
              <Input
                id="duration"
                type="number"
                min={1}
                value={form.durationMinutes}
                onChange={(e) => updateField("durationMinutes", e.target.value)}
                aria-invalid={Boolean(fieldErrors.durationMinutes)}
                aria-describedby={fieldErrors.durationMinutes ? "duration-error" : undefined}
                required
              />
              {fieldErrors.durationMinutes ? (
                <p id="duration-error" className={fieldErrorClass}>
                  {fieldErrors.durationMinutes}
                </p>
              ) : null}
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={submitting}>
                <CalendarPlus2 className="size-4" />
                {submitting ? "Создание..." : "Создать тип встречи"}
              </Button>
            </div>
          </form>
        </section>

        <section aria-labelledby="meeting-types-heading" className={cardClass}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2
                id="meeting-types-heading"
                className="text-[17px] font-extrabold leading-tight tracking-[-0.02em] text-[#172033]"
              >
                Типы встреч
              </h2>
              <p className="mt-0.5 text-[11px] text-[#64748b]">
                Доступные варианты, которые видит гость.
              </p>
            </div>
            {!loadingTypes && !typesError ? (
              <span className={`${pillClass} border-[#e2e8f0] bg-[#f1f5f9] text-[#475569]`}>
                {meetingTypes.length}
              </span>
            ) : null}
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
                Пока нет типов встреч.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {meetingTypes.map((mt) => (
                  <div
                    key={mt.id}
                    className="rounded-[18px] border border-[#e6edf8] bg-[#fbfcff] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm font-extrabold tracking-[-0.01em] text-[#172033]">
                        {mt.name}
                      </h3>
                      <span
                        className={`${pillClass} shrink-0 border-[#fed7aa] bg-[#fff7ed] text-[#c2410c]`}
                      >
                        {mt.durationMinutes} мин
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#94a3b8]">id: {mt.id}</p>
                    <p className="mt-1.5 text-xs text-[#64748b]">{mt.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section
          id="owner-bookings"
          aria-labelledby="owner-bookings-heading"
          className={`${cardClass} scroll-mt-4`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2
                id="owner-bookings-heading"
                className="text-[17px] font-extrabold leading-tight tracking-[-0.02em] text-[#172033]"
              >
                Предстоящие записи
              </h2>
              <p className="mt-0.5 text-[11px] text-[#64748b]">
                Общий список встреч всех типов. Время указано по Москве.
              </p>
            </div>
            {!loadingBookings && !bookingsError ? (
              <span className={`${pillClass} border-[#e2e8f0] bg-[#f1f5f9] text-[#475569]`}>
                {bookings.length}
              </span>
            ) : null}
          </div>
          <div className="mt-4">
            {loadingBookings ? (
              <p role="status" className="text-sm text-[#64748b]">
                Загрузка записей...
              </p>
            ) : bookingsError ? (
              <div role="alert" className={alertErrorClass}>
                {bookingsError}
              </div>
            ) : bookings.length === 0 ? (
              <p className="rounded-[14px] border border-[#e6edf8] bg-[#fbfcff] p-4 text-sm text-[#64748b]">
                Пока нет записей.
              </p>
            ) : (
              <div className="space-y-2.5">
                {bookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="rounded-[18px] border border-[#e6edf8] bg-[#fbfcff] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold tracking-[-0.01em] text-[#172033]">
                        {booking.meetingTypeName}
                      </h3>
                      <span className={`${pillClass} border-[#fed7aa] bg-[#fff7ed] text-[#c2410c]`}>
                        {booking.durationMinutes} мин
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748b]">
                      <span className="rounded-[10px] bg-[#fff7ed] px-2 py-1 font-bold text-[#c2410c]">
                        {formatMoscowDateTime(booking.startAt)}
                      </span>
                      <span>Начало: {formatMoscowDateTime(booking.startAt)} (Москва)</span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#64748b]">
                      Окончание: {formatMoscowDateTime(booking.endAt)} (Москва)
                    </p>
                    <p className="text-[11px] text-[#64748b]">
                      Создана: {formatMoscowDateTime(booking.createdAt)} (Москва)
                    </p>
                    <p className="mt-1.5 text-xs text-[#475569]">
                      Гость: {booking.guestName} ({booking.guestEmail})
                    </p>
                    {booking.topic?.trim() ? (
                      <p className="mt-1 text-xs text-[#475569]">
                        Тема встречи: <span className="font-semibold">{booking.topic.trim()}</span>
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </PageContainer>
  );
}
