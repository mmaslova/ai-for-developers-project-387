package api_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/mmaslova/ai-for-developers-project-387/internal/api"
)

func createMeetingTypeNamed(t *testing.T, handler http.Handler, id, name string, duration int) {
	t.Helper()
	createMeetingTypeForTest(t, handler, id, name, "Описание", duration)
}

func createBookingOK(t *testing.T, handler http.Handler, meetingTypeID, guestName, guestEmail, startAt string) api.Booking {
	t.Helper()
	return createBookingWithTopicOK(t, handler, meetingTypeID, guestName, guestEmail, startAt, nil)
}

func createBookingWithTopicOK(t *testing.T, handler http.Handler, meetingTypeID, guestName, guestEmail, startAt string, topic *string) api.Booking {
	t.Helper()
	rec := doRequest(t, handler, http.MethodPost, "/bookings",
		createBookingPayloadWithTopic(meetingTypeID, guestName, guestEmail, startAt, topic))
	if rec.Code != http.StatusCreated {
		t.Fatalf("create booking %s: status = %d, want %d (body=%s)", startAt, rec.Code, http.StatusCreated, rec.Body.String())
	}
	var booking api.Booking
	if err := json.Unmarshal(rec.Body.Bytes(), &booking); err != nil {
		t.Fatalf("decode created booking: %v", err)
	}
	return booking
}

func getOwnerBookings(t *testing.T, handler http.Handler) ([]api.OwnerBooking, *httptest.ResponseRecorder) {
	t.Helper()
	rec := doRequest(t, handler, http.MethodGet, "/owner/bookings", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusOK, rec.Body.String())
	}
	if got := rec.Header().Get("Content-Type"); got != "application/json" {
		t.Fatalf("Content-Type = %q, want application/json", got)
	}
	var bookings []api.OwnerBooking
	if err := json.Unmarshal(rec.Body.Bytes(), &bookings); err != nil {
		t.Fatalf("decode owner bookings: %v (body=%s)", err, rec.Body.String())
	}
	return bookings, rec
}

func TestOwnerBookingsEmptyArray(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	handler := newHandlerWithClock(now)

	bookings, rec := getOwnerBookings(t, handler)
	if bookings == nil {
		t.Fatalf("response is not a JSON array: %s", rec.Body.String())
	}
	if len(bookings) != 0 {
		t.Fatalf("bookings = %+v, want empty", bookings)
	}
	if strings.TrimSpace(rec.Body.String()) != "[]" {
		t.Fatalf("body = %q, want []", rec.Body.String())
	}
}

func TestOwnerBookingsFiltersSortsAndIncludesFlatFields(t *testing.T) {
	current := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	handler := newHandlerWithClockFunc(func() time.Time { return current })

	createMeetingTypeNamed(t, handler, "intro", "Знакомство", 30)
	createMeetingTypeNamed(t, handler, "deep", "Глубокий разбор", 60)

	running := createBookingOK(t, handler, "intro", "  Сейчас идёт  ", " now@Example.com ", "2026-03-10T10:30:00+03:00")
	later := createBookingOK(t, handler, "intro", "Позже", "later@example.com", "2026-03-11T12:00:00+03:00")
	topic := "Тема для утренней встречи"
	morning := createBookingWithTopicOK(t, handler, "deep", "Утро", "morning@example.com", "2026-03-11T10:00:00+03:00", &topic)
	middle := createBookingOK(t, handler, "intro", "Середина", "middle@example.com", "2026-03-11T11:00:00+03:00")

	// During the first booking: it is included even though it has already started.
	current = time.Date(2026, 3, 10, 10, 45, 0, 0, msk)
	bookings, _ := getOwnerBookings(t, handler)
	if len(bookings) != 4 {
		t.Fatalf("len(bookings) = %d, want 4: %+v", len(bookings), bookings)
	}
	wantOrder := []string{running.Id, morning.Id, middle.Id, later.Id}
	for i, wantID := range wantOrder {
		if bookings[i].Id != wantID {
			t.Fatalf("bookings[%d].id = %q, want %q (order %v)", i, bookings[i].Id, wantID, bookings)
		}
	}

	deepBooking := bookings[1]
	if deepBooking.MeetingTypeId != "deep" {
		t.Fatalf("meetingTypeId = %q, want deep", deepBooking.MeetingTypeId)
	}
	if deepBooking.MeetingTypeName != "Глубокий разбор" {
		t.Fatalf("meetingTypeName = %q, want Глубокий разбор", deepBooking.MeetingTypeName)
	}
	if deepBooking.DurationMinutes != 60 {
		t.Fatalf("durationMinutes = %d, want 60", deepBooking.DurationMinutes)
	}
	if deepBooking.GuestName != "Утро" || deepBooking.GuestEmail != "morning@example.com" {
		t.Fatalf("guest fields = %q / %q", deepBooking.GuestName, deepBooking.GuestEmail)
	}
	if deepBooking.Topic == nil || *deepBooking.Topic != "Тема для утренней встречи" {
		t.Fatalf("topic = %v, want Тема для утренней встречи", deepBooking.Topic)
	}
	if bookings[2].Id != middle.Id || bookings[2].Topic != nil {
		t.Fatalf("middle booking = %+v, want no topic and order preserved", bookings[2])
	}
	if got := deepBooking.StartAt.Format(time.RFC3339); got != "2026-03-11T10:00:00+03:00" {
		t.Fatalf("startAt = %q", got)
	}
	if got := deepBooking.EndAt.Format(time.RFC3339); got != "2026-03-11T11:00:00+03:00" {
		t.Fatalf("endAt = %q", got)
	}
	if got := deepBooking.CreatedAt.Format(time.RFC3339); got != "2026-03-10T10:00:00+03:00" {
		t.Fatalf("createdAt = %q", got)
	}

	// The running booking was stored with trimmed guest fields and email case preserved.
	if bookings[0].GuestName != "Сейчас идёт" || bookings[0].GuestEmail != "now@Example.com" {
		t.Fatalf("running guest = %q / %q", bookings[0].GuestName, bookings[0].GuestEmail)
	}

	// At the exact end time of the deep booking it is excluded, while the booking
	// starting exactly at now is still upcoming (endAt > now).
	current = time.Date(2026, 3, 11, 11, 0, 0, 0, msk)
	bookings, _ = getOwnerBookings(t, handler)
	if len(bookings) != 2 {
		t.Fatalf("len(bookings) = %d, want 2: %+v", len(bookings), bookings)
	}
	if bookings[0].Id != middle.Id || bookings[1].Id != later.Id {
		t.Fatalf("order at 11:00 = [%s %s], want [%s %s]", bookings[0].Id, bookings[1].Id, middle.Id, later.Id)
	}

	// At the exact end time of the last booking everything is excluded.
	current = time.Date(2026, 3, 11, 12, 30, 0, 0, msk)
	bookings, rec := getOwnerBookings(t, handler)
	if len(bookings) != 0 {
		t.Fatalf("bookings = %+v, want empty", bookings)
	}
	if strings.TrimSpace(rec.Body.String()) != "[]" {
		t.Fatalf("body = %q, want []", rec.Body.String())
	}
}
