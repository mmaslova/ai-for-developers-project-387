package main

import (
	"log"
	"net/http"
	"os"

	"github.com/mmaslova/ai-for-developers-project-387/internal/api"
	"github.com/mmaslova/ai-for-developers-project-387/internal/web"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	staticDir := os.Getenv("STATIC_DIR")
	if staticDir == "" {
		staticDir = "frontend/dist"
	}

	server := api.NewServer()
	apiMux := http.NewServeMux()
	h := api.HandlerFromMux(server, apiMux)
	handler := web.NewHandler(h, staticDir)

	addr := ":" + port
	log.Printf("listening on %s (static dir: %s)", addr, staticDir)
	if err := http.ListenAndServe(addr, handler); err != nil {
		log.Fatal(err)
	}
}
