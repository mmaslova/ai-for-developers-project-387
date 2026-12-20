package api_test

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/mmaslova/ai-for-developers-project-387/internal/api"
)

var msk = time.FixedZone("MSK", 3*60*60)

func newHandlerWithClockFunc(clock func() time.Time) http.Handler {
	return api.HandlerFromMux(api.NewServer(api.WithClock(clock)), http.NewServeMux())
}

func newHandlerWithClock(now time.Time) http.Handler {
	return newHandlerWithClockFunc(func() time.Time { return now })
}

func createMeetingTypeForTest(t *testing.T, handler http.Handler, id, name, description string, duration int) {
	t.Helper()
	rec := doRequest(t, handler, http.MethodPost, "/meeting-types",
		createMeetingTypeBody(id, name, description, duration))
	if rec.Code != http.StatusCreated {
		t.Fatalf("create meeting type %q: status = %d, want %d (body=%s)", id, rec.Code, http.StatusCreated, rec.Body.String())
	}
}

func createTypeForSlots(t *testing.T, handler http.Handler, id string, duration int) {
	t.Helper()
	createMeetingTypeForTest(t, handler, id, "Встреча "+id, "Описание встречи", duration)
}

func getSlots(t *testing.T, handler http.Handler, id string) (api.SlotAvailability, *api.ErrorResponse) {
	t.Helper()
	rec := doRequest(t, handler, http.MethodGet, "/meeting-types/"+id+"/slots", nil)
	if rec.Code == http.StatusOK {
		if got := rec.Header().Get("Content-Type"); got != "application/json" {
			t.Fatalf("Content-Type = %q, want application/json", got)
		}
		var availability api.SlotAvailability
		if err := json.Unmarshal(rec.Body.Bytes(), &availability); err != nil {
			t.Fatalf("decode availability: %v (body=%s)", err, rec.Body.String())
		}
		return availability, nil
	}
	if got := rec.Header().Get("Content-Type"); got != "application/json" {
		t.Fatalf("error Content-Type = %q, want application/json", got)
	}
	var envelope api.ErrorResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &envelope); err != nil {
		t.Fatalf("decode error: %v (body=%s)", err, rec.Body.String())
	}
	return api.SlotAvailability{}, &envelope
}

func slotTimes(slots []api.Slot) []string {
	out := make([]string, len(slots))
	for i, slot := range slots {
		out[i] = slot.StartAt.Format(time.RFC3339)
	}
	return out
}

func TestSlotsWindowAndGrid(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	handler := newHandlerWithClock(now)
	createTypeForSlots(t, handler, "intro", 30)

	availability, errEnv := getSlots(t, handler, "intro")
	if errEnv != nil {
		t.Fatalf("unexpected error: %+v", errEnv)
	}
	if availability.MeetingTypeId != "intro" {
		t.Fatalf("meetingTypeId = %q", availability.MeetingTypeId)
	}
	if availability.Timezone != api.EuropeMoscow {
		t.Fatalf("timezone = %q, want %q", availability.Timezone, api.EuropeMoscow)
	}
	if got := availability.WindowStart.Format("2006-01-02"); got != "2026-03-10" {
		t.Fatalf("windowStart = %q, want 2026-03-10", got)
	}
	if got := availability.WindowEnd.Format("2006-01-02"); got != "2026-03-23" {
		t.Fatalf("windowEnd = %q, want 2026-03-23", got)
	}
	if len(availability.Days) != 14 {
		t.Fatalf("len(days) = %d, want 14", len(availability.Days))
	}
	for i, day := range availability.Days {
		wantDate := time.Date(2026, 3, 10+i, 0, 0, 0, 0, msk).Format("2006-01-02")
		if got := day.Date.Format("2006-01-02"); got != wantDate {
			t.Fatalf("day[%d].date = %q, want %q", i, got, wantDate)
		}
		for _, slot := range day.Slots {
			if slot.Status != api.Available {
				t.Fatalf("day[%d] slot %s status = %q, want available", i, slot.StartAt, slot.Status)
			}
			if !strings.HasSuffix(slot.StartAt.Format(time.RFC3339), "+03:00") {
				t.Fatalf("day[%d] slot start %s is not +03:00", i, slot.StartAt.Format(time.RFC3339))
			}
			if !slot.StartAt.Before(slot.EndAt) || slot.StartAt.Add(30*time.Minute).Unix() != slot.EndAt.Unix() {
				t.Fatalf("day[%d] slot %s..%s duration != 30m", i, slot.StartAt, slot.EndAt)
			}
		}
	}

	// Today at 10:00: starts strictly after 10:00 -> 10:30 ... 17:30 (15 slots).
	today := availability.Days[0].Slots
	if len(today) != 15 {
		t.Fatalf("today slots count = %d, want 15 (%v)", len(today), slotTimes(today))
	}
	if got := slotTimes(today)[0]; got != "2026-03-10T10:30:00+03:00" {
		t.Fatalf("first today slot = %q, want 10:30", got)
	}
	if got := slotTimes(today)[len(today)-1]; got != "2026-03-10T17:30:00+03:00" {
		t.Fatalf("last today slot = %q, want 17:30", got)
	}

	// A future day has 09:00 ... 17:30 (18 slots), including weekend days.
	future := availability.Days[1].Slots
	if len(future) != 18 {
		t.Fatalf("future day slots count = %d, want 18", len(future))
	}
	if got := slotTimes(future)[0]; got != "2026-03-11T09:00:00+03:00" {
		t.Fatalf("first future slot = %q, want 09:00", got)
	}
	if got := slotTimes(future)[len(future)-1]; got != "2026-03-11T17:30:00+03:00" {
		t.Fatalf("last future slot = %q, want 17:30", got)
	}
	// Saturday 2026-03-14 and Sunday 2026-03-15 are included with slots.
	if len(availability.Days[4].Slots) == 0 || availability.Days[4].Date.Weekday() != time.Saturday {
		t.Fatalf("Saturday should have slots: %+v", availability.Days[4])
	}
	if len(availability.Days[5].Slots) == 0 || availability.Days[5].Date.Weekday() != time.Sunday {
		t.Fatalf("Sunday should have slots: %+v", availability.Days[5])
	}
}

func TestSlotsDurationFitsWorkingHours(t *testing.T) {
	now := time.Date(2026, 3, 10, 8, 0, 0, 0, msk)
	cases := []struct {
		duration    int
		wantCount   int
		wantFirst   string
		wantLast    string
		wantLastEnd string
	}{
		{duration: 1, wantCount: 18, wantFirst: "09:00", wantLast: "17:30", wantLastEnd: "17:31"},
		{duration: 45, wantCount: 17, wantFirst: "09:00", wantLast: "17:00", wantLastEnd: "17:45"},
		{duration: 90, wantCount: 16, wantFirst: "09:00", wantLast: "16:30", wantLastEnd: "18:00"},
		{duration: 540, wantCount: 1, wantFirst: "09:00", wantLast: "09:00", wantLastEnd: "18:00"},
	}

	for _, tc := range cases {
		t.Run(fmt.Sprintf("duration %d", tc.duration), func(t *testing.T) {
			handler := newHandlerWithClock(now)
			id := fmt.Sprintf("type-%d", tc.duration)
			createTypeForSlots(t, handler, id, tc.duration)
			availability, errEnv := getSlots(t, handler, id)
			if errEnv != nil {
				t.Fatalf("unexpected error: %+v", errEnv)
			}
			// Today at 08:00 is before working hours, so today has the full set too.
			today := availability.Days[0].Slots
			if len(today) != tc.wantCount {
				t.Fatalf("slots count = %d, want %d (%v)", len(today), tc.wantCount, slotTimes(today))
			}
			if got := today[0].StartAt.Format("15:04"); got != tc.wantFirst {
				t.Fatalf("first start = %q, want %q", got, tc.wantFirst)
			}
			if got := today[len(today)-1].StartAt.Format("15:04"); got != tc.wantLast {
				t.Fatalf("last start = %q, want %q", got, tc.wantLast)
			}
			if got := today[len(today)-1].EndAt.Format("15:04"); got != tc.wantLastEnd {
				t.Fatalf("last end = %q, want %q", got, tc.wantLastEnd)
			}
		})
	}
}

func TestSlotsTodayStrictlyFutureAndMidnightShift(t *testing.T) {
	t.Run("exactly at start excludes current slot", func(t *testing.T) {
		now := time.Date(2026, 3, 10, 9, 0, 0, 0, msk)
		handler := newHandlerWithClock(now)
		createTypeForSlots(t, handler, "intro", 30)
		availability, _ := getSlots(t, handler, "intro")
		if got := availability.Days[0].Slots[0].StartAt.Format(time.RFC3339); got != "2026-03-10T09:30:00+03:00" {
			t.Fatalf("first slot = %q, want 09:30", got)
		}
	})

	t.Run("before working hours includes 09:00", func(t *testing.T) {
		now := time.Date(2026, 3, 10, 8, 59, 0, 0, msk)
		handler := newHandlerWithClock(now)
		createTypeForSlots(t, handler, "intro", 30)
		availability, _ := getSlots(t, handler, "intro")
		if got := availability.Days[0].Slots[0].StartAt.Format(time.RFC3339); got != "2026-03-10T09:00:00+03:00" {
			t.Fatalf("first slot = %q, want 09:00", got)
		}
	})

	t.Run("midnight Moscow shifts window even for UTC previous day", func(t *testing.T) {
		// 2026-03-10 21:30 UTC == 2026-03-11 00:30 Moscow.
		now := time.Date(2026, 3, 10, 21, 30, 0, 0, time.UTC)
		handler := newHandlerWithClock(now)
		createTypeForSlots(t, handler, "intro", 30)
		availability, _ := getSlots(t, handler, "intro")
		if got := availability.WindowStart.Format("2006-01-02"); got != "2026-03-11" {
			t.Fatalf("windowStart = %q, want 2026-03-11", got)
		}
		if got := availability.WindowEnd.Format("2006-01-02"); got != "2026-03-24" {
			t.Fatalf("windowEnd = %q, want 2026-03-24", got)
		}
		if got := availability.Days[0].Slots[0].StartAt.Format(time.RFC3339); got != "2026-03-11T09:00:00+03:00" {
			t.Fatalf("first slot after midnight = %q, want 09:00", got)
		}
	})

	t.Run("after 18:00 today has empty slots but window stays 14 days", func(t *testing.T) {
		now := time.Date(2026, 3, 10, 18, 0, 0, 0, msk)
		handler := newHandlerWithClock(now)
		createTypeForSlots(t, handler, "intro", 30)
		availability, errEnv := getSlots(t, handler, "intro")
		if errEnv != nil {
			t.Fatalf("unexpected error: %+v", errEnv)
		}
		if len(availability.Days) != 14 {
			t.Fatalf("len(days) = %d, want 14", len(availability.Days))
		}
		if len(availability.Days[0].Slots) != 0 {
			t.Fatalf("today slots = %v, want empty", slotTimes(availability.Days[0].Slots))
		}
		if len(availability.Days[1].Slots) != 18 {
			t.Fatalf("tomorrow slots count = %d, want 18", len(availability.Days[1].Slots))
		}
	})
}

func statusByStart(t *testing.T, slots []api.Slot, start string) api.SlotStatus {
	t.Helper()
	for _, slot := range slots {
		if slot.StartAt.Format("15:04") == start {
			return slot.Status
		}
	}
	t.Fatalf("slot starting %s not found in %v", start, slotTimes(slots))
	return ""
}

func TestSlotsBookedStatusesWithFullAndPartialOverlap(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	handler := newHandlerWithClock(now)
	createTypeForSlots(t, handler, "short", 30)
	createTypeForSlots(t, handler, "long", 45)

	// Book a 45-minute slot of another meeting type: 10:00-10:45.
	rec := doRequest(t, handler, http.MethodPost, "/bookings",
		createBookingPayload("long", "Гость", "guest@example.com", "2026-03-11T10:00:00+03:00"))
	if rec.Code != http.StatusCreated {
		t.Fatalf("booking status = %d, want %d (body=%s)", rec.Code, http.StatusCreated, rec.Body.String())
	}

	short, errEnv := getSlots(t, handler, "short")
	if errEnv != nil {
		t.Fatalf("unexpected error: %+v", errEnv)
	}
	shortDay := short.Days[1].Slots
	wantShort := map[string]api.SlotStatus{
		"09:00": api.Available,
		"09:30": api.Available, // adjacent before 10:00
		"10:00": api.Booked,    // full overlap
		"10:30": api.Booked,    // partial overlap with another meeting type
		"11:00": api.Available, // adjacent after 10:45
	}
	for start, want := range wantShort {
		if got := statusByStart(t, shortDay, start); got != want {
			t.Fatalf("short slot %s status = %q, want %q", start, got, want)
		}
	}

	long, errEnv := getSlots(t, handler, "long")
	if errEnv != nil {
		t.Fatalf("unexpected error: %+v", errEnv)
	}
	longDay := long.Days[1].Slots
	wantLong := map[string]api.SlotStatus{
		"09:00": api.Available, // 09:00-09:45
		"09:30": api.Booked,    // 09:30-10:15 partial overlap
		"10:00": api.Booked,    // exact overlap
		"10:30": api.Booked,    // 10:30-11:15 partial overlap
		"11:00": api.Available, // 11:00-11:45 adjacent
	}
	for start, want := range wantLong {
		if got := statusByStart(t, longDay, start); got != want {
			t.Fatalf("long slot %s status = %q, want %q", start, got, want)
		}
	}
}

func TestSlotsUnknownMeetingType(t *testing.T) {
	now := time.Date(2026, 3, 10, 10, 0, 0, 0, msk)
	handler := newHandlerWithClock(now)

	rec := doRequest(t, handler, http.MethodGet, "/meeting-types/missing/slots", nil)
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
}
