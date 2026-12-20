package smoke

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

func startServer(t *testing.T) string {
	t.Helper()

	root, err := filepath.Abs(filepath.Join("..", ".."))
	if err != nil {
		t.Fatalf("resolve repo root: %v", err)
	}

	exe := filepath.Join(t.TempDir(), "server")
	if runtime.GOOS == "windows" {
		exe += ".exe"
	}

	build := exec.Command("go", "build", "-o", exe, "./cmd/server")
	build.Dir = root
	if out, err := build.CombinedOutput(); err != nil {
		t.Fatalf("build server: %v\n%s", err, out)
	}

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("pick free port: %v", err)
	}
	port := ln.Addr().(*net.TCPAddr).Port
	if err := ln.Close(); err != nil {
		t.Fatalf("close temporary listener: %v", err)
	}

	cmd := exec.Command(exe)
	cmd.Dir = root
	cmd.Env = append(os.Environ(), fmt.Sprintf("PORT=%d", port))
	if err := cmd.Start(); err != nil {
		t.Fatalf("start server: %v", err)
	}
	t.Cleanup(func() {
		_ = cmd.Process.Kill()
		_, _ = cmd.Process.Wait()
	})

	client := &http.Client{Timeout: 2 * time.Second}
	baseURL := fmt.Sprintf("http://127.0.0.1:%d", port)
	url := baseURL + "/health"
	deadline := time.Now().Add(45 * time.Second)
	var lastErr error

	for time.Now().Before(deadline) {
		resp, err := client.Get(url)
		if err == nil {
			body, readErr := io.ReadAll(resp.Body)
			_ = resp.Body.Close()
			var health struct {
				Status string `json:"status"`
			}
			decodeErr := json.Unmarshal(body, &health)
			if resp.StatusCode == http.StatusOK && readErr == nil && decodeErr == nil && health.Status == "ok" {
				return baseURL
			}
			lastErr = fmt.Errorf("status=%d body=%q readErr=%v decodeErr=%v", resp.StatusCode, body, readErr, decodeErr)
		} else {
			lastErr = err
		}
		time.Sleep(250 * time.Millisecond)
	}

	t.Fatalf("server did not respond on %s: %v", url, lastErr)
	return ""
}

func request(t *testing.T, client *http.Client, method, url string, body []byte) (*http.Response, []byte) {
	t.Helper()

	var reader io.Reader
	if body != nil {
		reader = bytes.NewReader(body)
	}
	req, err := http.NewRequest(method, url, reader)
	if err != nil {
		t.Fatalf("create request %s %s: %v", method, url, err)
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := client.Do(req)
	if err != nil {
		t.Fatalf("%s %s: %v", method, url, err)
	}
	defer func() { _ = resp.Body.Close() }()
	payload, err := io.ReadAll(resp.Body)
	if err != nil {
		t.Fatalf("read response %s %s: %v", method, url, err)
	}
	return resp, payload
}

func TestHealthSmoke(t *testing.T) {
	startServer(t)
}

func TestAPIResponsesSmoke(t *testing.T) {
	baseURL := startServer(t)
	client := &http.Client{Timeout: 5 * time.Second}

	for _, path := range []string{"/meeting-types", "/api/meeting-types"} {
		resp, body := request(t, client, http.MethodGet, baseURL+path, nil)
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("GET %s status = %d, want %d (body=%s)", path, resp.StatusCode, http.StatusOK, body)
		}
		if ct := resp.Header.Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
			t.Fatalf("GET %s Content-Type = %q, want application/json", path, ct)
		}
		var meetingTypes []json.RawMessage
		if err := json.Unmarshal(body, &meetingTypes); err != nil {
			t.Fatalf("decode GET %s: %v (body=%s)", path, err, body)
		}
		if len(meetingTypes) != 0 {
			t.Fatalf("GET %s returned %d meeting types, want 0", path, len(meetingTypes))
		}
	}

	createBody := []byte(`{"id":"smoke-call","name":"Smoke call","description":"Smoke test meeting type","durationMinutes":30}`)
	resp, body := request(t, client, http.MethodPost, baseURL+"/meeting-types", createBody)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("POST /meeting-types status = %d, want %d (body=%s)", resp.StatusCode, http.StatusCreated, body)
	}
	var created struct {
		ID              string `json:"id"`
		Name            string `json:"name"`
		Description     string `json:"description"`
		DurationMinutes int    `json:"durationMinutes"`
	}
	if err := json.Unmarshal(body, &created); err != nil {
		t.Fatalf("decode POST /meeting-types: %v (body=%s)", err, body)
	}
	if created.ID != "smoke-call" || created.Name != "Smoke call" ||
		created.Description != "Smoke test meeting type" || created.DurationMinutes != 30 {
		t.Fatalf("created meeting type = %+v", created)
	}

	resp, body = request(t, client, http.MethodGet, baseURL+"/api/meeting-types", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("GET /api/meeting-types status = %d, want %d (body=%s)", resp.StatusCode, http.StatusOK, body)
	}
	var listed []struct {
		ID string `json:"id"`
	}
	if err := json.Unmarshal(body, &listed); err != nil {
		t.Fatalf("decode GET /api/meeting-types: %v (body=%s)", err, body)
	}
	if len(listed) != 1 || listed[0].ID != "smoke-call" {
		t.Fatalf("GET /api/meeting-types = %+v, want one smoke-call", listed)
	}

	resp, body = request(t, client, http.MethodGet, baseURL+"/meeting-types/smoke-call/slots", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("GET slots status = %d, want %d (body=%s)", resp.StatusCode, http.StatusOK, body)
	}
	var slots struct {
		MeetingTypeID string            `json:"meetingTypeId"`
		WindowStart   string            `json:"windowStart"`
		WindowEnd     string            `json:"windowEnd"`
		Timezone      string            `json:"timezone"`
		Days          []json.RawMessage `json:"days"`
	}
	if err := json.Unmarshal(body, &slots); err != nil {
		t.Fatalf("decode GET slots: %v (body=%s)", err, body)
	}
	if slots.MeetingTypeID != "smoke-call" || slots.Timezone != "Europe/Moscow" ||
		slots.WindowStart == "" || slots.WindowEnd == "" || len(slots.Days) != 30 {
		t.Fatalf("slots response = %+v", slots)
	}
}
