package api_test

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"
)

func createBookingPayloadWithTopic(meetingTypeID, guestName, guestEmail, startAt string, topic any) []byte {
	body, _ := json.Marshal(map[string]any{
		"meetingTypeId": meetingTypeID,
		"guestName":     guestName,
		"guestEmail":    guestEmail,
		"startAt":       startAt,
		"topic":         topic,
	})
	return body
}

func decodeJSONMap(t *testing.T, body []byte) map[string]any {
	t.Helper()
	var raw map[string]any
	if err := json.Unmarshal(body, &raw); err != nil {
		t.Fatalf("decode raw JSON: %v (body=%s)", err, body)
	}
	return raw
}

func getOwnerBookingsRaw(t *testing.T, handler http.Handler) []map[string]any {
	t.Helper()
	rec := doRequest(t, handler, http.MethodGet, "/owner/bookings", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("owner bookings status = %d, want %d (body=%s)", rec.Code, http.StatusOK, rec.Body.String())
	}
	var raw []map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &raw); err != nil {
		t.Fatalf("decode owner bookings raw: %v (body=%s)", err, rec.Body.String())
	}
	return raw
}

func TestCreateBookingTopicIsTrimmedAndReturnedInOwnerBookings(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	handler := newHandlerWithClock(now)
	createTypeForSlots(t, handler, "intro", 30)

	rec := doRequest(t, handler, http.MethodPost, "/bookings",
		createBookingPayloadWithTopic("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00", "  Обсудить проект  "))
	if rec.Code != http.StatusCreated {
		t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusCreated, rec.Body.String())
	}
	raw := decodeJSONMap(t, rec.Body.Bytes())
	if got, ok := raw["topic"]; !ok || got != "Обсудить проект" {
		t.Fatalf("POST /bookings topic = %v (present=%v), want %q", got, ok, "Обсудить проект")
	}

	ownerRaw := getOwnerBookingsRaw(t, handler)
	if len(ownerRaw) != 1 {
		t.Fatalf("owner bookings len = %d, want 1: %+v", len(ownerRaw), ownerRaw)
	}
	if got, ok := ownerRaw[0]["topic"]; !ok || got != "Обсудить проект" {
		t.Fatalf("GET /owner/bookings topic = %v (present=%v), want %q", got, ok, "Обсудить проект")
	}
}

func TestCreateBookingWithoutTopicOmitsTopicFromResponses(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	cases := []struct {
		name    string
		payload []byte
	}{
		{name: "field omitted", payload: createBookingPayload("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00")},
		{name: "null", payload: createBookingPayloadWithTopic("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00", nil)},
		{name: "empty string", payload: createBookingPayloadWithTopic("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00", "")},
		{name: "whitespace only", payload: createBookingPayloadWithTopic("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00", "   ")},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			handler := newHandlerWithClock(now)
			createTypeForSlots(t, handler, "intro", 30)

			rec := doRequest(t, handler, http.MethodPost, "/bookings", tc.payload)
			if rec.Code != http.StatusCreated {
				t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusCreated, rec.Body.String())
			}
			raw := decodeJSONMap(t, rec.Body.Bytes())
			if _, exists := raw["topic"]; exists {
				t.Fatalf("POST /bookings must omit topic key: %s", rec.Body.String())
			}
			for _, flatField := range []string{"meetingTypeName", "durationMinutes"} {
				if _, exists := raw[flatField]; exists {
					t.Fatalf("POST /bookings response must not include %q: %s", flatField, rec.Body.String())
				}
			}

			ownerRaw := getOwnerBookingsRaw(t, handler)
			if len(ownerRaw) != 1 {
				t.Fatalf("owner bookings len = %d, want 1: %+v", len(ownerRaw), ownerRaw)
			}
			if _, exists := ownerRaw[0]["topic"]; exists {
				t.Fatalf("GET /owner/bookings must omit topic key: %+v", ownerRaw[0])
			}
		})
	}
}

func TestCreateBookingTopicLengthBoundary(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	validTopic := strings.Repeat("я", 200)
	tooLongTopic := strings.Repeat("я", 201)

	t.Run("200 unicode characters after trim accepted", func(t *testing.T) {
		handler := newHandlerWithClock(now)
		createTypeForSlots(t, handler, "intro", 30)

		rec := doRequest(t, handler, http.MethodPost, "/bookings",
			createBookingPayloadWithTopic("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00", "  "+validTopic+"  "))
		if rec.Code != http.StatusCreated {
			t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusCreated, rec.Body.String())
		}
		raw := decodeJSONMap(t, rec.Body.Bytes())
		if got := raw["topic"]; got != validTopic {
			t.Fatalf("POST /bookings topic = %v, want 200 trimmed unicode chars", got)
		}
		ownerRaw := getOwnerBookingsRaw(t, handler)
		if len(ownerRaw) != 1 || ownerRaw[0]["topic"] != validTopic {
			t.Fatalf("GET /owner/bookings topic mismatch: %+v", ownerRaw)
		}
	})

	t.Run("201 unicode characters rejected without booking or slot occupancy", func(t *testing.T) {
		handler := newHandlerWithClock(now)
		createTypeForSlots(t, handler, "intro", 30)

		rec := doRequest(t, handler, http.MethodPost, "/bookings",
			createBookingPayloadWithTopic("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00", tooLongTopic))
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusBadRequest, rec.Body.String())
		}
		envelope := decodeErrorEnvelope(t, rec)
		if envelope.Error.Code != "validation_error" {
			t.Fatalf("error.code = %q, want validation_error", envelope.Error.Code)
		}
		if envelope.Error.FieldErrors == nil {
			t.Fatalf("fieldErrors is missing: %s", rec.Body.String())
		}
		const wantMessage = "Тема встречи должна быть не длиннее 200 символов."
		if got := (*envelope.Error.FieldErrors)["topic"]; got != wantMessage {
			t.Fatalf("fieldErrors.topic = %q, want %q", got, wantMessage)
		}

		ownerRaw := getOwnerBookingsRaw(t, handler)
		if len(ownerRaw) != 0 {
			t.Fatalf("owner bookings = %+v, want empty after rejected attempt", ownerRaw)
		}
		availability, errEnv := getSlots(t, handler, "intro")
		if errEnv != nil {
			t.Fatalf("unexpected slots error: %+v", errEnv)
		}
		if got := statusByStart(t, availability.Days[1].Slots, "10:00"); got != "available" {
			t.Fatalf("slot 10:00 status = %q, want available", got)
		}

		retry := doRequest(t, handler, http.MethodPost, "/bookings",
			createBookingPayloadWithTopic("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00", "Короткая тема"))
		if retry.Code != http.StatusCreated {
			t.Fatalf("retry status = %d, want %d (body=%s)", retry.Code, http.StatusCreated, retry.Body.String())
		}
		ownerRaw = getOwnerBookingsRaw(t, handler)
		if len(ownerRaw) != 1 || ownerRaw[0]["topic"] != "Короткая тема" {
			t.Fatalf("owner bookings after retry = %+v, want one booking with topic", ownerRaw)
		}
	})
}

func TestBookingTopicDoesNotAffectSlotsConflictsOrAdjacency(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	handler := newHandlerWithClock(now)
	createTypeForSlots(t, handler, "intro", 30)
	createTypeForSlots(t, handler, "deep", 60)

	created := doRequest(t, handler, http.MethodPost, "/bookings",
		createBookingPayloadWithTopic("intro", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00", "  Проект  "))
	if created.Code != http.StatusCreated {
		t.Fatalf("booking status = %d, want %d (body=%s)", created.Code, http.StatusCreated, created.Body.String())
	}

	introSlots, errEnv := getSlots(t, handler, "intro")
	if errEnv != nil {
		t.Fatalf("unexpected intro slots error: %+v", errEnv)
	}
	for start, want := range map[string]string{
		"09:30": "available",
		"10:00": "booked",
		"10:30": "available",
	} {
		if got := string(statusByStart(t, introSlots.Days[1].Slots, start)); got != want {
			t.Fatalf("intro slot %s = %q, want %q", start, got, want)
		}
	}

	deepSlots, errEnv := getSlots(t, handler, "deep")
	if errEnv != nil {
		t.Fatalf("unexpected deep slots error: %+v", errEnv)
	}
	for start, want := range map[string]string{
		"09:00": "available",
		"09:30": "booked",
		"10:00": "booked",
		"10:30": "available",
	} {
		if got := string(statusByStart(t, deepSlots.Days[1].Slots, start)); got != want {
			t.Fatalf("deep slot %s = %q, want %q", start, got, want)
		}
	}

	conflict := doRequest(t, handler, http.MethodPost, "/bookings",
		createBookingPayloadWithTopic("intro", "Второй гость", "guest2@example.com", "2026-03-11T10:00:00+03:00", "Другая тема"))
	if conflict.Code != http.StatusConflict {
		t.Fatalf("conflict status = %d, want %d (body=%s)", conflict.Code, http.StatusConflict, conflict.Body.String())
	}
	envelope := decodeErrorEnvelope(t, conflict)
	if envelope.Error.Code != "slot_conflict" || envelope.Error.FieldErrors != nil {
		t.Fatalf("conflict error = %+v, want slot_conflict without fieldErrors", envelope.Error)
	}

	adjacent := doRequest(t, handler, http.MethodPost, "/bookings",
		createBookingPayloadWithTopic("intro", "Сосед", "guest3@example.com", "2026-03-11T10:30:00+03:00", "Соседняя тема"))
	if adjacent.Code != http.StatusCreated {
		t.Fatalf("adjacent booking status = %d, want %d (body=%s)", adjacent.Code, http.StatusCreated, adjacent.Body.String())
	}
}

func TestBookingTopicDoesNotAffectOwnerBookingsFilteringSortingOrFields(t *testing.T) {
	current := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	handler := newHandlerWithClockFunc(func() time.Time { return current })
	createMeetingTypeNamed(t, handler, "intro", "Знакомство", 30)

	book := func(guestName, startAt string, topic *string) map[string]any {
		t.Helper()
		payload := map[string]any{
			"meetingTypeId": "intro",
			"guestName":     guestName,
			"guestEmail":    "guest@example.com",
			"startAt":       startAt,
		}
		if topic != nil {
			payload["topic"] = *topic
		}
		body, err := json.Marshal(payload)
		if err != nil {
			t.Fatalf("marshal payload: %v", err)
		}
		rec := doRequest(t, handler, http.MethodPost, "/bookings", body)
		if rec.Code != http.StatusCreated {
			t.Fatalf("booking %s: status = %d, want %d (body=%s)", startAt, rec.Code, http.StatusCreated, rec.Body.String())
		}
		return decodeJSONMap(t, rec.Body.Bytes())
	}

	late := book("Позже", "2026-03-11T12:00:00+03:00", nil)
	middle := book("Середина", "2026-03-11T10:00:00+03:00", ptr("  Проект  "))
	early := book("Рано", "2026-03-11T11:00:00+03:00", ptr("Тема"))

	if middle["topic"] != "Проект" {
		t.Fatalf("POST /bookings topic = %v, want Проект", middle["topic"])
	}
	for _, flatField := range []string{"meetingTypeName", "durationMinutes"} {
		if _, exists := middle[flatField]; exists {
			t.Fatalf("POST /bookings with topic must not include %q: %+v", flatField, middle)
		}
	}
	if _, exists := late["topic"]; exists {
		t.Fatalf("POST /bookings without topic must omit topic key: %+v", late)
	}

	ownerRaw := getOwnerBookingsRaw(t, handler)
	if len(ownerRaw) != 3 {
		t.Fatalf("owner bookings len = %d, want 3: %+v", len(ownerRaw), ownerRaw)
	}
	wantOrder := []string{middle["id"].(string), early["id"].(string), late["id"].(string)}
	for i, wantID := range wantOrder {
		if ownerRaw[i]["id"] != wantID {
			t.Fatalf("owner bookings[%d].id = %v, want %s (order %+v)", i, ownerRaw[i]["id"], wantID, ownerRaw)
		}
	}
	if ownerRaw[0]["topic"] != "Проект" || ownerRaw[1]["topic"] != "Тема" {
		t.Fatalf("owner topics = %v, %v", ownerRaw[0]["topic"], ownerRaw[1]["topic"])
	}
	if _, exists := ownerRaw[2]["topic"]; exists {
		t.Fatalf("owner booking without topic must omit topic key: %+v", ownerRaw[2])
	}
	fullFields := []string{
		"id", "meetingTypeId", "meetingTypeName", "durationMinutes",
		"guestName", "guestEmail", "startAt", "endAt", "createdAt",
	}
	for i, item := range ownerRaw {
		for _, field := range fullFields {
			if _, exists := item[field]; !exists {
				t.Fatalf("owner bookings[%d] missing %q: %+v", i, field, item)
			}
		}
	}

	// The running booking stays included while other filtering is based only on endAt > now.
	current = time.Date(2026, 3, 11, 10, 15, 0, 0, msk)
	ownerRaw = getOwnerBookingsRaw(t, handler)
	if len(ownerRaw) != 3 || ownerRaw[0]["id"] != middle["id"] {
		t.Fatalf("owner bookings during middle = %+v, want 3 with middle first", ownerRaw)
	}
	current = time.Date(2026, 3, 11, 10, 30, 0, 0, msk)
	ownerRaw = getOwnerBookingsRaw(t, handler)
	if len(ownerRaw) != 2 || ownerRaw[0]["id"] != early["id"] || ownerRaw[1]["id"] != late["id"] {
		t.Fatalf("owner bookings after middle end = %+v, want [early late]", ownerRaw)
	}
}

func ptr(value string) *string {
	return &value
}
