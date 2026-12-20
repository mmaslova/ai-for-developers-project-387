package web

import (
	"net/http"
	"os"
	"path"
	"strings"
)

func isAPIPath(p string) bool {
	return p == "/health" ||
		p == "/meeting-types" ||
		strings.HasPrefix(p, "/meeting-types/") ||
		p == "/bookings" ||
		strings.HasPrefix(p, "/bookings/") ||
		p == "/owner/bookings"
}

// NewHandler serves the API under both its root paths and the /api prefix used
// by the frontend, and serves the built single-page application from staticDir.
func NewHandler(apiHandler http.Handler, staticDir string) http.Handler {
	staticFS := http.Dir(staticDir)
	fileServer := http.FileServer(staticFS)

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p := r.URL.Path

		if p == "/api" || strings.HasPrefix(p, "/api/") {
			clone := r.Clone(r.Context())
			clone.URL.Path = strings.TrimPrefix(p, "/api")
			clone.URL.RawPath = ""
			if clone.URL.Path == "" {
				clone.URL.Path = "/"
			}
			apiHandler.ServeHTTP(w, clone)
			return
		}

		if isAPIPath(p) {
			apiHandler.ServeHTTP(w, r)
			return
		}

		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.NotFound(w, r)
			return
		}

		if _, err := os.Stat(staticDir); err != nil {
			http.NotFound(w, r)
			return
		}

		clean := path.Clean("/" + p)
		if clean != "/" {
			name := strings.TrimPrefix(clean, "/")
			if f, err := staticFS.Open(name); err == nil {
				info, statErr := f.Stat()
				_ = f.Close()
				if statErr == nil && !info.IsDir() {
					fileServer.ServeHTTP(w, r)
					return
				}
			}
			if path.Ext(clean) != "" {
				http.NotFound(w, r)
				return
			}
		}

		// Client-side routes fall back to index.html.
		indexReq := r.Clone(r.Context())
		indexReq.URL.Path = "/"
		indexReq.URL.RawPath = ""
		w.Header().Set("Cache-Control", "no-cache")
		fileServer.ServeHTTP(w, indexReq)
	})
}
