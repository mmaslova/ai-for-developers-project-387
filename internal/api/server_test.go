package api_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/mmaslova/ai-for-developers-project-387/internal/api"
)

func newHandler() http.Handler {
	return api.HandlerFromMux(api.NewServer(), http.NewServeMux())
}

func doRequest(t *testing.T, handler http.Handler, method, path string, body []byte) *httptest.ResponseRecorder {
	t.Helper()

	var reader *bytes.Reader
	if body == nil {
		reader = bytes.NewReader(nil)
	} else {
		reader = bytes.NewReader(body)
	}
	req := httptest.NewRequest(method, path, reader)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec
}

func TestListMeetingTypesReturnsEmptyArray(t *testing.T) {
	handler := newHandler()

	rec := doRequest(t, handler, http.MethodGet, "/meeting-types", nil)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
	}
	if got := rec.Header().Get("Content-Type"); got != "application/json" {
		t.Fatalf("Content-Type = %q, want %q", got, "application/json")
	}

	var meetingTypes []api.MeetingType
	if err := json.Unmarshal(rec.Body.Bytes(), &meetingTypes); err != nil {
		t.Fatalf("decode response: %v (body=%s)", err, rec.Body.String())
	}
	if meetingTypes == nil {
		t.Fatalf("response is not a JSON array: %s", rec.Body.String())
	}
	if len(meetingTypes) != 0 {
		t.Fatalf("meeting types = %+v, want empty", meetingTypes)
	}
}

func TestCreateMeetingTypeThenListReturnsIt(t *testing.T) {
	handler := newHandler()
	payload := []byte(`{"id":"intro-call","name":"Знакомство","description":"Короткий звонок","durationMinutes":30}`)

	createRec := doRequest(t, handler, http.MethodPost, "/meeting-types", payload)
	if createRec.Code != http.StatusCreated {
		t.Fatalf("create status = %d, want %d (body=%s)", createRec.Code, http.StatusCreated, createRec.Body.String())
	}
	if got := createRec.Header().Get("Content-Type"); got != "application/json" {
		t.Fatalf("create Content-Type = %q, want %q", got, "application/json")
	}

	var created api.MeetingType
	if err := json.Unmarshal(createRec.Body.Bytes(), &created); err != nil {
		t.Fatalf("decode created meeting type: %v", err)
	}
	want := api.MeetingType{
		Id:              "intro-call",
		Name:            "Знакомство",
		Description:     "Короткий звонок",
		DurationMinutes: 30,
	}
	if created != want {
		t.Fatalf("created = %+v, want %+v", created, want)
	}

	listRec := doRequest(t, handler, http.MethodGet, "/meeting-types", nil)
	if listRec.Code != http.StatusOK {
		t.Fatalf("list status = %d, want %d", listRec.Code, http.StatusOK)
	}
	if got := listRec.Header().Get("Content-Type"); got != "application/json" {
		t.Fatalf("list Content-Type = %q, want %q", got, "application/json")
	}

	var meetingTypes []api.MeetingType
	if err := json.Unmarshal(listRec.Body.Bytes(), &meetingTypes); err != nil {
		t.Fatalf("decode list response: %v", err)
	}
	if len(meetingTypes) != 1 || meetingTypes[0] != want {
		t.Fatalf("meeting types = %+v, want [%+v]", meetingTypes, want)
	}
}
