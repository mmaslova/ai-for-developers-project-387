package api_test

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/mmaslova/ai-for-developers-project-387/internal/api"
)

func createBookingPayload(meetingTypeID, guestName, guestEmail, startAt string) []byte {
	return createBookingPayloadWithTopic(meetingTypeID, guestName, guestEmail, startAt, nil)
}

func createBookingPayloadWithTopic(meetingTypeID, guestName, guestEmail, startAt string, topic *string) []byte {
	payload := map[string]any{
		"meetingTypeId": meetingTypeID,
		"guestName":     guestName,
		"guestEmail":    guestEmail,
		"startAt":       startAt,
	}
	if topic != nil {
		payload["topic"] = *topic
	}
	body, _ := json.Marshal(payload)
	return body
}

func TestCreateBookingSuccess(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	handler := newHandlerWithClock(now)
	createTypeForSlots(t, handler, "intro", 45)

	// 2026-03-11 07:00 UTC == 2026-03-11 10:00 Moscow.
	rec := doRequest(t, handler, http.MethodPost, "/bookings",
		createBookingPayload("intro", "  Анна  ", " Anna@Example.COM ", "2026-03-11T07:00:00Z"))

	if rec.Code != http.StatusCreated {
		t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusCreated, rec.Body.String())
	}
	if got := rec.Header().Get("Content-Type"); got != "application/json" {
		t.Fatalf("Content-Type = %q, want application/json", got)
	}

	var raw map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &raw); err != nil {
		t.Fatalf("decode raw: %v", err)
	}
	for _, flatField := range []string{"meetingTypeName", "durationMinutes"} {
		if _, exists := raw[flatField]; exists {
			t.Fatalf("POST /bookings response must not include %q: %s", flatField, rec.Body.String())
		}
	}

	var booked api.Booking
	if err := json.Unmarshal(rec.Body.Bytes(), &booked); err != nil {
		t.Fatalf("decode booking: %v", err)
	}
	if booked.Id == "" {
		t.Fatalf("booking id is empty")
	}
	if booked.MeetingTypeId != "intro" {
		t.Fatalf("meetingTypeId = %q, want intro", booked.MeetingTypeId)
	}
	if booked.GuestName != "Анна" {
		t.Fatalf("guestName = %q, want trimmed Анна", booked.GuestName)
	}
	if booked.GuestEmail != "Anna@Example.COM" {
		t.Fatalf("guestEmail = %q, want trimmed case-preserved email", booked.GuestEmail)
	}
	if got := booked.StartAt.Format(time.RFC3339); got != "2026-03-11T10:00:00+03:00" {
		t.Fatalf("startAt = %q, want Moscow time 2026-03-11T10:00:00+03:00", got)
	}
	if got := booked.EndAt.Format(time.RFC3339); got != "2026-03-11T10:45:00+03:00" {
		t.Fatalf("endAt = %q, want 2026-03-11T10:45:00+03:00", got)
	}
	if got := booked.CreatedAt.Format(time.RFC3339); got != "2026-03-10T10:00:00+03:00" {
		t.Fatalf("createdAt = %q, want 2026-03-10T10:00:00+03:00", got)
	}
}

func TestCreateBookingOptionalTopic(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	validTopic200 := strings.Repeat("я", 200)
	invalidTopic201 := strings.Repeat("я", 201)

	t.Run("trimmed topic is stored and returned", func(t *testing.T) {
		handler := newHandlerWithClock(now)
		createTypeForSlots(t, handler, "intro", 30)
		topic := "  Обсудить проект  "
		rec := doRequest(t, handler, http.MethodPost, "/bookings",
			createBookingPayloadWithTopic("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00", &topic))
		if rec.Code != http.StatusCreated {
			t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusCreated, rec.Body.String())
		}
		var booked api.Booking
		if err := json.Unmarshal(rec.Body.Bytes(), &booked); err != nil {
			t.Fatalf("decode booking: %v", err)
		}
		if booked.Topic == nil || *booked.Topic != "Обсудить проект" {
			t.Fatalf("topic = %v, want trimmed Обсудить проект", booked.Topic)
		}

		listRec := doRequest(t, handler, http.MethodGet, "/owner/bookings", nil)
		var ownerBookings []api.OwnerBooking
		if err := json.Unmarshal(listRec.Body.Bytes(), &ownerBookings); err != nil {
			t.Fatalf("decode owner bookings: %v", err)
		}
		if len(ownerBookings) != 1 || ownerBookings[0].Topic == nil || *ownerBookings[0].Topic != "Обсудить проект" {
			t.Fatalf("owner bookings topic = %+v, want Обсудить проект", ownerBookings)
		}
	})

	for _, tc := range []struct {
		name  string
		topic *string
	}{
		{name: "omitted topic"},
		{name: "blank topic", topic: func() *string { s := "   "; return &s }()},
	} {
		t.Run(tc.name, func(t *testing.T) {
			handler := newHandlerWithClock(now)
			createTypeForSlots(t, handler, "intro", 30)
			rec := doRequest(t, handler, http.MethodPost, "/bookings",
				createBookingPayloadWithTopic("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00", tc.topic))
			if rec.Code != http.StatusCreated {
				t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusCreated, rec.Body.String())
			}
			var raw map[string]any
			if err := json.Unmarshal(rec.Body.Bytes(), &raw); err != nil {
				t.Fatalf("decode raw: %v", err)
			}
			if _, exists := raw["topic"]; exists {
				t.Fatalf("POST /bookings response must omit topic when not provided: %s", rec.Body.String())
			}
			listRec := doRequest(t, handler, http.MethodGet, "/owner/bookings", nil)
			var ownerRaw []map[string]any
			if err := json.Unmarshal(listRec.Body.Bytes(), &ownerRaw); err != nil {
				t.Fatalf("decode owner bookings: %v", err)
			}
			if len(ownerRaw) != 1 {
				t.Fatalf("owner bookings = %s, want 1 item", listRec.Body.String())
			}
			if _, exists := ownerRaw[0]["topic"]; exists {
				t.Fatalf("owner bookings must omit topic when not provided: %s", listRec.Body.String())
			}
		})
	}

	t.Run("topic length validation", func(t *testing.T) {
		handler := newHandlerWithClock(now)
		createTypeForSlots(t, handler, "intro", 30)
		rec := doRequest(t, handler, http.MethodPost, "/bookings",
			createBookingPayloadWithTopic("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00", &invalidTopic201))
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusBadRequest, rec.Body.String())
		}
		envelope := decodeErrorEnvelope(t, rec)
		if envelope.Error.Code != api.ValidationError {
			t.Fatalf("error.code = %q, want %q", envelope.Error.Code, api.ValidationError)
		}
		if envelope.Error.FieldErrors == nil {
			t.Fatalf("fieldErrors is missing: %s", rec.Body.String())
		}
		if _, ok := (*envelope.Error.FieldErrors)["topic"]; !ok {
			t.Fatalf("fieldErrors = %+v, want key topic", *envelope.Error.FieldErrors)
		}

		rec = doRequest(t, handler, http.MethodPost, "/bookings",
			createBookingPayloadWithTopic("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00", &validTopic200))
		if rec.Code != http.StatusCreated {
			t.Fatalf("boundary topic status = %d, want %d (body=%s)", rec.Code, http.StatusCreated, rec.Body.String())
		}
	})
}

func TestCreateBookingAcceptsAnyOffset(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	handler := newHandlerWithClock(now)
	createTypeForSlots(t, handler, "intro", 30)

	// 2026-03-11 12:00 +05:00 == 2026-03-11 10:00 Moscow.
	rec := doRequest(t, handler, http.MethodPost, "/bookings",
		createBookingPayload("intro", "Гость", "guest@example.com", "2026-03-11T12:00:00+05:00"))
	if rec.Code != http.StatusCreated {
		t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusCreated, rec.Body.String())
	}
	var booked api.Booking
	if err := json.Unmarshal(rec.Body.Bytes(), &booked); err != nil {
		t.Fatalf("decode booking: %v", err)
	}
	if got := booked.StartAt.Format(time.RFC3339); got != "2026-03-11T10:00:00+03:00" {
		t.Fatalf("startAt = %q, want 2026-03-11T10:00:00+03:00", got)
	}
}

func TestCreateBookingGuestValidation(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	validName100 := strings.Repeat("я", 100)
	invalidName101 := strings.Repeat("я", 101)
	validEmail254 := strings.Repeat("a", 242) + "@example.com" // 242 + 12 = 254
	invalidEmail255 := strings.Repeat("a", 243) + "@example.com"

	cases := []struct {
		name       string
		guestName  string
		guestEmail string
		field      string
	}{
		{name: "empty name", guestName: "", guestEmail: "guest@example.com", field: "guestName"},
		{name: "spaces name", guestName: "   ", guestEmail: "guest@example.com", field: "guestName"},
		{name: "name too long", guestName: invalidName101, guestEmail: "guest@example.com", field: "guestName"},
		{name: "empty email", guestName: "Гость", guestEmail: "", field: "guestEmail"},
		{name: "spaces email", guestName: "Гость", guestEmail: "  ", field: "guestEmail"},
		{name: "email without at", guestName: "Гость", guestEmail: "guest.example.com", field: "guestEmail"},
		{name: "email without dot in domain", guestName: "Гость", guestEmail: "guest@example", field: "guestEmail"},
		{name: "email empty local", guestName: "Гость", guestEmail: "@example.com", field: "guestEmail"},
		{name: "email empty domain", guestName: "Гость", guestEmail: "guest@", field: "guestEmail"},
		{name: "email with spaces", guestName: "Гость", guestEmail: "guest @example.com", field: "guestEmail"},
		{name: "email too long", guestName: "Гость", guestEmail: invalidEmail255, field: "guestEmail"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			handler := newHandlerWithClock(now)
			createTypeForSlots(t, handler, "intro", 30)
			rec := doRequest(t, handler, http.MethodPost, "/bookings",
				createBookingPayload("intro", tc.guestName, tc.guestEmail, "2026-03-11T10:00:00+03:00"))
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusBadRequest, rec.Body.String())
			}
			envelope := decodeErrorEnvelope(t, rec)
			if envelope.Error.Code != api.ValidationError {
				t.Fatalf("error.code = %q, want %q", envelope.Error.Code, api.ValidationError)
			}
			if envelope.Error.FieldErrors == nil {
				t.Fatalf("fieldErrors is missing: %s", rec.Body.String())
			}
			if _, ok := (*envelope.Error.FieldErrors)[tc.field]; !ok {
				t.Fatalf("fieldErrors = %+v, want key %q", *envelope.Error.FieldErrors, tc.field)
			}
		})
	}

	// Boundaries accepted.
	handler := newHandlerWithClock(now)
	createTypeForSlots(t, handler, "intro", 30)
	rec := doRequest(t, handler, http.MethodPost, "/bookings",
		createBookingPayload("intro", validName100, validEmail254, "2026-03-11T10:00:00+03:00"))
	if rec.Code != http.StatusCreated {
		t.Fatalf("boundary guest fields status = %d, want %d (body=%s)", rec.Code, http.StatusCreated, rec.Body.String())
	}
}

func TestCreateBookingMeetingTypeValidation(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)

	t.Run("empty meetingTypeId", func(t *testing.T) {
		handler := newHandlerWithClock(now)
		rec := doRequest(t, handler, http.MethodPost, "/bookings",
			createBookingPayload("", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00"))
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusBadRequest, rec.Body.String())
		}
		envelope := decodeErrorEnvelope(t, rec)
		if envelope.Error.Code != api.ValidationError {
			t.Fatalf("error.code = %q, want %q", envelope.Error.Code, api.ValidationError)
		}
		if envelope.Error.FieldErrors == nil {
			t.Fatalf("fieldErrors is missing: %s", rec.Body.String())
		}
		if _, ok := (*envelope.Error.FieldErrors)["meetingTypeId"]; !ok {
			t.Fatalf("fieldErrors = %+v, want key meetingTypeId", *envelope.Error.FieldErrors)
		}
	})

	t.Run("unknown meetingTypeId", func(t *testing.T) {
		handler := newHandlerWithClock(now)
		rec := doRequest(t, handler, http.MethodPost, "/bookings",
			createBookingPayload("missing", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00"))
		if rec.Code != http.StatusNotFound {
			t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusNotFound, rec.Body.String())
		}
		envelope := decodeErrorEnvelope(t, rec)
		if envelope.Error.Code != api.MeetingTypeNotFound {
			t.Fatalf("error.code = %q, want %q", envelope.Error.Code, api.MeetingTypeNotFound)
		}
		if envelope.Error.FieldErrors != nil {
			t.Fatalf("fieldErrors = %+v, want absent", *envelope.Error.FieldErrors)
		}
	})
}

func TestCreateBookingStartAtValidation(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)

	rawCases := []struct {
		name    string
		payload []byte
	}{
		{name: "malformed json", payload: []byte(`{"meetingTypeId":`)},
		{name: "unknown field", payload: []byte(`{"meetingTypeId":"intro","guestName":"Гость","guestEmail":"guest@example.com","startAt":"2026-03-11T10:00:00+03:00","extra":1}`)},
		{name: "missing startAt", payload: []byte(`{"meetingTypeId":"intro","guestName":"Гость","guestEmail":"guest@example.com"}`)},
		{name: "null startAt", payload: []byte(`{"meetingTypeId":"intro","guestName":"Гость","guestEmail":"guest@example.com","startAt":null}`)},
		{name: "number startAt", payload: []byte(`{"meetingTypeId":"intro","guestName":"Гость","guestEmail":"guest@example.com","startAt":123}`)},
	}
	for _, tc := range rawCases {
		t.Run(tc.name, func(t *testing.T) {
			handler := newHandlerWithClock(now)
			createTypeForSlots(t, handler, "intro", 30)
			rec := doRequest(t, handler, http.MethodPost, "/bookings", tc.payload)
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusBadRequest, rec.Body.String())
			}
			envelope := decodeErrorEnvelope(t, rec)
			if envelope.Error.Code != api.ValidationError {
				t.Fatalf("error.code = %q, want %q", envelope.Error.Code, api.ValidationError)
			}
			if tc.name == "malformed json" || tc.name == "unknown field" {
				if envelope.Error.FieldErrors != nil {
					t.Fatalf("fieldErrors = %+v, want absent", *envelope.Error.FieldErrors)
				}
				var raw map[string]any
				if err := json.Unmarshal(rec.Body.Bytes(), &raw); err != nil {
					t.Fatalf("decode raw: %v", err)
				}
				errorObj := raw["error"].(map[string]any)
				if _, exists := errorObj["fieldErrors"]; exists {
					t.Fatalf("fieldErrors key must be absent: %s", rec.Body.String())
				}
				return
			}
			if envelope.Error.FieldErrors == nil {
				t.Fatalf("fieldErrors is missing: %s", rec.Body.String())
			}
			if _, ok := (*envelope.Error.FieldErrors)["startAt"]; !ok {
				t.Fatalf("fieldErrors = %+v, want key startAt", *envelope.Error.FieldErrors)
			}
		})
	}

	cases := []struct {
		name    string
		startAt string
	}{
		{name: "invalid format", startAt: "not-a-date"},
		{name: "date without timezone", startAt: "2026-03-11T10:00:00"},
		{name: "before window", startAt: "2026-03-09T10:00:00+03:00"},
		{name: "after window", startAt: "2026-03-24T09:00:00+03:00"},
		{name: "working hours before", startAt: "2026-03-11T08:30:00+03:00"},
		{name: "working hours end overflow", startAt: "2026-03-11T17:45:00+03:00"},
		{name: "not on grid 10:15", startAt: "2026-03-11T10:15:00+03:00"},
		{name: "not on grid 10:10", startAt: "2026-03-11T10:10:00+03:00"},
		{name: "seconds not zero", startAt: "2026-03-11T10:00:30+03:00"},
		{name: "in the past today", startAt: "2026-03-10T09:00:00+03:00"},
		{name: "exactly now", startAt: "2026-03-10T10:00:00+03:00"},
		{name: "utc equivalent outside working hours", startAt: "2026-03-11T05:00:00Z"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			handler := newHandlerWithClock(now)
			createTypeForSlots(t, handler, "intro", 30)
			rec := doRequest(t, handler, http.MethodPost, "/bookings",
				createBookingPayload("intro", "Гость", "guest@example.com", tc.startAt))
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusBadRequest, rec.Body.String())
			}
			envelope := decodeErrorEnvelope(t, rec)
			if envelope.Error.Code != api.ValidationError {
				t.Fatalf("error.code = %q, want %q", envelope.Error.Code, api.ValidationError)
			}
			if envelope.Error.FieldErrors == nil {
				t.Fatalf("fieldErrors is missing: %s", rec.Body.String())
			}
			if _, ok := (*envelope.Error.FieldErrors)["startAt"]; !ok {
				t.Fatalf("fieldErrors = %+v, want key startAt", *envelope.Error.FieldErrors)
			}
		})
	}

	// Valid boundary slots: today strictly later than now, window last day at 17:30.
	validStarts := []string{
		"2026-03-10T10:30:00+03:00",
		"2026-03-23T17:30:00+03:00",
	}
	for i, startAt := range validStarts {
		handler := newHandlerWithClock(now)
		createTypeForSlots(t, handler, "intro", 30)
		rec := doRequest(t, handler, http.MethodPost, "/bookings",
			createBookingPayload("intro", "Гость", "guest@example.com", startAt))
		if rec.Code != http.StatusCreated {
			t.Fatalf("valid start %d (%s): status = %d, want %d (body=%s)", i, startAt, rec.Code, http.StatusCreated, rec.Body.String())
		}
	}
}

func TestCreateBookingConflictAndAdjacent(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	handler := newHandlerWithClock(now)
	createTypeForSlots(t, handler, "intro", 30)
	createTypeForSlots(t, handler, "deep", 90)

	first := doRequest(t, handler, http.MethodPost, "/bookings",
		createBookingPayload("intro", "Гость 1", "guest1@example.com", "2026-03-11T10:00:00+03:00"))
	if first.Code != http.StatusCreated {
		t.Fatalf("first booking status = %d, want %d (body=%s)", first.Code, http.StatusCreated, first.Body.String())
	}

	// Exact overlap and partial overlap, including another meeting type.
	conflicts := []struct {
		name    string
		payload []byte
	}{
		{name: "exact same slot", payload: createBookingPayload("intro", "Гость 2", "guest2@example.com", "2026-03-11T10:00:00+03:00")},
		{name: "partial overlap with another type before", payload: createBookingPayload("deep", "Гость 3", "guest3@example.com", "2026-03-11T09:30:00+03:00")},
		{name: "another type starting at same time", payload: createBookingPayload("deep", "Гость 4", "guest4@example.com", "2026-03-11T10:00:00+03:00")},
	}
	for _, tc := range conflicts {
		t.Run(tc.name, func(t *testing.T) {
			rec := doRequest(t, handler, http.MethodPost, "/bookings", tc.payload)
			if rec.Code != http.StatusConflict {
				t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusConflict, rec.Body.String())
			}
			envelope := decodeErrorEnvelope(t, rec)
			if envelope.Error.Code != api.SlotConflict {
				t.Fatalf("error.code = %q, want %q", envelope.Error.Code, api.SlotConflict)
			}
			if envelope.Error.FieldErrors != nil {
				t.Fatalf("fieldErrors = %+v, want absent", *envelope.Error.FieldErrors)
			}
			if !strings.Contains(strings.ToLower(envelope.Error.Message), "занят") {
				t.Fatalf("slot_conflict message should explain the slot is taken: %q", envelope.Error.Message)
			}
		})
	}

	// Adjacent intervals are allowed: before 09:30-10:00 and after 10:30-11:00.
	adjacent := []string{
		"2026-03-11T09:30:00+03:00",
		"2026-03-11T10:30:00+03:00",
	}
	for _, startAt := range adjacent {
		rec := doRequest(t, handler, http.MethodPost, "/bookings",
			createBookingPayload("intro", "Гость", "guest@example.com", startAt))
		if rec.Code != http.StatusCreated {
			t.Fatalf("adjacent booking %s: status = %d, want %d (body=%s)", startAt, rec.Code, http.StatusCreated, rec.Body.String())
		}
	}
}

func TestCreateBookingConcurrentRequestsOnlyOneSucceeds(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	handler := newHandlerWithClock(now)
	createTypeForSlots(t, handler, "intro", 30)

	const attempts = 12
	statuses := make(chan int, attempts)
	var wg sync.WaitGroup
	start := make(chan struct{})
	for i := 0; i < attempts; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			rec := doRequest(t, handler, http.MethodPost, "/bookings",
				createBookingPayload("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00"))
			statuses <- rec.Code
		}()
	}
	close(start)
	wg.Wait()
	close(statuses)

	created := 0
	conflicts := 0
	for status := range statuses {
		switch status {
		case http.StatusCreated:
			created++
		case http.StatusConflict:
			conflicts++
		default:
			t.Fatalf("unexpected status %d", status)
		}
	}
	if created != 1 || conflicts != attempts-1 {
		t.Fatalf("created = %d, conflicts = %d; want 1 and %d", created, conflicts, attempts-1)
	}

	listRec := doRequest(t, handler, http.MethodGet, "/owner/bookings", nil)
	if listRec.Code != http.StatusOK {
		t.Fatalf("owner bookings status = %d, want %d", listRec.Code, http.StatusOK)
	}
	var stored []api.OwnerBooking
	if err := json.Unmarshal(listRec.Body.Bytes(), &stored); err != nil {
		t.Fatalf("decode owner bookings: %v", err)
	}
	if len(stored) != 1 {
		t.Fatalf("stored bookings = %d, want 1", len(stored))
	}
}
