package api_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/mmaslova/ai-for-developers-project-387/internal/api"
)

func createMeetingTypeBody(id, name, description string, duration int) []byte {
	body, _ := json.Marshal(map[string]any{
		"id":              id,
		"name":            name,
		"description":     description,
		"durationMinutes": duration,
	})
	return body
}

func decodeErrorEnvelope(t *testing.T, rec *httptest.ResponseRecorder) api.ErrorResponse {
	t.Helper()
	if got := rec.Header().Get("Content-Type"); got != "application/json" {
		t.Fatalf("Content-Type = %q, want %q (body=%s)", got, "application/json", rec.Body.String())
	}
	var envelope api.ErrorResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &envelope); err != nil {
		t.Fatalf("decode error response: %v (body=%s)", err, rec.Body.String())
	}
	if envelope.Error.Message == "" {
		t.Fatalf("error.message is empty: %s", rec.Body.String())
	}
	return envelope
}

func TestCreateMeetingTypeNormalizesFieldsAndKeepsCreationOrder(t *testing.T) {
	handler := newHandler()

	for _, payload := range []struct {
		id          string
		name        string
		description string
		duration    int
	}{
		{id: "intro-call", name: "  Знакомство  ", description: "  Короткий звонок  ", duration: 30},
		{id: "deep-dive", name: "Глубокий разбор", description: "Подробно разберём детали", duration: 45},
	} {
		rec := doRequest(t, handler, http.MethodPost, "/meeting-types",
			createMeetingTypeBody(payload.id, payload.name, payload.description, payload.duration))
		if rec.Code != http.StatusCreated {
			t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusCreated, rec.Body.String())
		}
		if got := rec.Header().Get("Content-Type"); got != "application/json" {
			t.Fatalf("Content-Type = %q, want %q", got, "application/json")
		}
		var mt api.MeetingType
		if err := json.Unmarshal(rec.Body.Bytes(), &mt); err != nil {
			t.Fatalf("decode created: %v", err)
		}
		want := api.MeetingType{
			Id:              payload.id,
			Name:            strings.TrimSpace(payload.name),
			Description:     strings.TrimSpace(payload.description),
			DurationMinutes: int32(payload.duration),
		}
		if mt != want {
			t.Fatalf("created = %+v, want %+v", mt, want)
		}
	}

	listRec := doRequest(t, handler, http.MethodGet, "/meeting-types", nil)
	if listRec.Code != http.StatusOK {
		t.Fatalf("list status = %d", listRec.Code)
	}
	var list []api.MeetingType
	if err := json.Unmarshal(listRec.Body.Bytes(), &list); err != nil {
		t.Fatalf("decode list: %v", err)
	}
	if len(list) != 2 || list[0].Id != "intro-call" || list[1].Id != "deep-dive" {
		t.Fatalf("list = %+v, want creation order [intro-call deep-dive]", list)
	}
}

func TestCreateMeetingTypeValidationFields(t *testing.T) {
	validName := strings.Repeat("я", 100)
	tooLongName := strings.Repeat("я", 101)
	validDescription := strings.Repeat("о", 1000)
	tooLongDescription := strings.Repeat("о", 1001)
	validID64 := "a" + strings.Repeat("b", 63)
	tooLongID := "a" + strings.Repeat("b", 64)

	cases := []struct {
		name    string
		payload []byte
		field   string
	}{
		{name: "empty id", payload: createMeetingTypeBody("", "Имя", "Описание", 30), field: "id"},
		{name: "id too long", payload: createMeetingTypeBody(tooLongID, "Имя", "Описание", 30), field: "id"},
		{name: "id leading dash", payload: createMeetingTypeBody("-dash", "Имя", "Описание", 30), field: "id"},
		{name: "id leading underscore", payload: createMeetingTypeBody("_under", "Имя", "Описание", 30), field: "id"},
		{name: "id with space", payload: createMeetingTypeBody("bad id", "Имя", "Описание", 30), field: "id"},
		{name: "id with unicode", payload: createMeetingTypeBody("тип", "Имя", "Описание", 30), field: "id"},
		{name: "id with dot", payload: createMeetingTypeBody("a.b", "Имя", "Описание", 30), field: "id"},
		{name: "name empty after trim", payload: createMeetingTypeBody("valid-id", "   ", "Описание", 30), field: "name"},
		{name: "name too long", payload: createMeetingTypeBody("valid-id", tooLongName, "Описание", 30), field: "name"},
		{name: "description empty after trim", payload: createMeetingTypeBody("valid-id", "Имя", "  ", 30), field: "description"},
		{name: "description too long", payload: createMeetingTypeBody("valid-id", "Имя", tooLongDescription, 30), field: "description"},
		{name: "duration zero", payload: createMeetingTypeBody("valid-id", "Имя", "Описание", 0), field: "durationMinutes"},
		{name: "duration too large", payload: createMeetingTypeBody("valid-id", "Имя", "Описание", 541), field: "durationMinutes"},
		{name: "multiple invalid fields", payload: createMeetingTypeBody("", "", "", 0), field: "id"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			handler := newHandler()
			rec := doRequest(t, handler, http.MethodPost, "/meeting-types", tc.payload)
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
			if tc.name == "multiple invalid fields" {
				for _, key := range []string{"id", "name", "description", "durationMinutes"} {
					if _, ok := (*envelope.Error.FieldErrors)[key]; !ok {
						t.Fatalf("fieldErrors = %+v, want key %q", *envelope.Error.FieldErrors, key)
					}
				}
			}
		})
	}

	// Boundary values that must be accepted.
	boundaryPayloads := [][]byte{
		createMeetingTypeBody("a", validName, validDescription, 1),
		createMeetingTypeBody(validID64, "Имя", "Описание", 540),
		createMeetingTypeBody("A0_-", "Имя", "Описание", 45),
	}
	for i, payload := range boundaryPayloads {
		handler := newHandler()
		rec := doRequest(t, handler, http.MethodPost, "/meeting-types", payload)
		if rec.Code != http.StatusCreated {
			t.Fatalf("boundary payload %d: status = %d, want %d (body=%s)", i, rec.Code, http.StatusCreated, rec.Body.String())
		}
	}
}

func TestCreateMeetingTypeDuplicateID(t *testing.T) {
	handler := newHandler()
	payload := createMeetingTypeBody("intro-call", "Знакомство", "Короткий звонок", 30)

	first := doRequest(t, handler, http.MethodPost, "/meeting-types", payload)
	if first.Code != http.StatusCreated {
		t.Fatalf("first status = %d, want %d", first.Code, http.StatusCreated)
	}

	second := doRequest(t, handler, http.MethodPost, "/meeting-types", payload)
	if second.Code != http.StatusConflict {
		t.Fatalf("second status = %d, want %d (body=%s)", second.Code, http.StatusConflict, second.Body.String())
	}
	envelope := decodeErrorEnvelope(t, second)
	if envelope.Error.Code != api.MeetingTypeExists {
		t.Fatalf("error.code = %q, want %q", envelope.Error.Code, api.MeetingTypeExists)
	}
	if envelope.Error.FieldErrors == nil {
		t.Fatalf("fieldErrors is missing: %s", second.Body.String())
	}
	if _, ok := (*envelope.Error.FieldErrors)["id"]; !ok {
		t.Fatalf("fieldErrors = %+v, want key id", *envelope.Error.FieldErrors)
	}

	// Uniqueness is case-sensitive.
	differentCase := doRequest(t, handler, http.MethodPost, "/meeting-types",
		createMeetingTypeBody("Intro-Call", "Знакомство", "Короткий звонок", 30))
	if differentCase.Code != http.StatusCreated {
		t.Fatalf("different case status = %d, want %d (body=%s)", differentCase.Code, http.StatusCreated, differentCase.Body.String())
	}

	listRec := doRequest(t, handler, http.MethodGet, "/meeting-types", nil)
	var list []api.MeetingType
	if err := json.Unmarshal(listRec.Body.Bytes(), &list); err != nil {
		t.Fatalf("decode list: %v", err)
	}
	if len(list) != 2 {
		t.Fatalf("len(list) = %d, want 2", len(list))
	}
}

func TestCreateMeetingTypeInvalidJSONAndUnknownFields(t *testing.T) {
	cases := []struct {
		name string
		body []byte
	}{
		{name: "malformed", body: []byte(`{"id":`)},
		{name: "empty body", body: []byte(``)},
		{name: "unknown field", body: []byte(`{"id":"a","name":"Имя","description":"Описание","durationMinutes":30,"extra":true}`)},
		{name: "wrong type", body: []byte(`{"id":"a","name":"Имя","description":"Описание","durationMinutes":"30"}`)},
		{name: "trailing data", body: []byte(`{"id":"a","name":"Имя","description":"Описание","durationMinutes":30}{}`)},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			handler := newHandler()
			rec := doRequest(t, handler, http.MethodPost, "/meeting-types", tc.body)
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want %d (body=%s)", rec.Code, http.StatusBadRequest, rec.Body.String())
			}
			envelope := decodeErrorEnvelope(t, rec)
			if envelope.Error.Code != api.ValidationError {
				t.Fatalf("error.code = %q, want %q", envelope.Error.Code, api.ValidationError)
			}
			if envelope.Error.FieldErrors != nil {
				t.Fatalf("fieldErrors = %+v, want absent", *envelope.Error.FieldErrors)
			}

			var raw map[string]any
			if err := json.Unmarshal(rec.Body.Bytes(), &raw); err != nil {
				t.Fatalf("decode raw: %v", err)
			}
			errorObj, ok := raw["error"].(map[string]any)
			if !ok {
				t.Fatalf("missing error object: %s", rec.Body.String())
			}
			if _, exists := errorObj["fieldErrors"]; exists {
				t.Fatalf("fieldErrors key must be absent: %s", rec.Body.String())
			}
		})
	}
}
