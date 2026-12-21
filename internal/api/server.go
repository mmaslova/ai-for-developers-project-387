package api

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"sort"
	"strings"
	"sync"
	"time"

	openapi_types "github.com/oapi-codegen/runtime/types"

	"github.com/mmaslova/ai-for-developers-project-387/internal/domain"
)

type Server struct {
	mu            sync.Mutex
	meetingTypes  []domain.MeetingType
	bookings      []domain.Booking
	nextBookingID int
	now           func() time.Time
}

// Option configures a Server.
type Option func(*Server)

// WithClock overrides the server clock (used by tests).
func WithClock(clock func() time.Time) Option {
	return func(s *Server) {
		s.now = clock
	}
}

func NewServer(opts ...Option) *Server {
	s := &Server{
		meetingTypes: make([]domain.MeetingType, 0),
		bookings:     make([]domain.Booking, 0),
		now:          time.Now,
	}
	for _, opt := range opts {
		opt(s)
	}
	return s
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, code ErrorCode, message string, fieldErrors map[string]string) {
	detail := ErrorDetail{
		Code:    code,
		Message: message,
	}
	if len(fieldErrors) > 0 {
		detail.FieldErrors = &fieldErrors
	}
	writeJSON(w, status, ErrorResponse{Error: detail})
}

func readJSON(r *http.Request, dst any) error {
	defer func() { _ = r.Body.Close() }()
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		return err
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		return errors.New("unexpected trailing data")
	}
	return nil
}

func meetingTypeFromDomain(mt domain.MeetingType) MeetingType {
	return MeetingType{
		Id:              mt.ID,
		Name:            mt.Name,
		Description:     mt.Description,
		DurationMinutes: int32(mt.DurationMinutes),
	}
}

func (s *Server) findMeetingType(id string) (domain.MeetingType, bool) {
	for _, mt := range s.meetingTypes {
		if mt.ID == id {
			return mt, true
		}
	}
	return domain.MeetingType{}, false
}

func (s *Server) GetHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, Health{Status: "ok"})
}

func (s *Server) ListMeetingTypes(w http.ResponseWriter, _ *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()

	out := make([]MeetingType, len(s.meetingTypes))
	for i, mt := range s.meetingTypes {
		out[i] = meetingTypeFromDomain(mt)
	}
	writeJSON(w, http.StatusOK, out)
}

func (s *Server) CreateMeetingType(w http.ResponseWriter, r *http.Request) {
	var req CreateMeetingTypeRequest
	if err := readJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, ValidationError, "Некорректный JSON в теле запроса.", nil)
		return
	}

	mt, fieldErrors := domain.ValidateMeetingType(domain.MeetingTypeInput{
		ID:              req.Id,
		Name:            req.Name,
		Description:     req.Description,
		DurationMinutes: int(req.DurationMinutes),
	})
	if len(fieldErrors) > 0 {
		writeError(w, http.StatusBadRequest, ValidationError, "Проверьте заполнение полей.", fieldErrors)
		return
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	if _, exists := s.findMeetingType(mt.ID); exists {
		writeError(w, http.StatusConflict, MeetingTypeExists, "Тип встречи с таким идентификатором уже существует.", map[string]string{
			"id": "Тип встречи с таким идентификатором уже существует.",
		})
		return
	}

	s.meetingTypes = append(s.meetingTypes, mt)
	writeJSON(w, http.StatusCreated, meetingTypeFromDomain(mt))
}

func (s *Server) GetMeetingTypeSlots(w http.ResponseWriter, _ *http.Request, meetingTypeId string) {
	s.mu.Lock()
	mt, ok := s.findMeetingType(meetingTypeId)
	if !ok {
		s.mu.Unlock()
		writeError(w, http.StatusNotFound, MeetingTypeNotFound, "Тип встречи не найден.", nil)
		return
	}
	now := s.now()
	bookings := make([]domain.Booking, len(s.bookings))
	copy(bookings, s.bookings)
	s.mu.Unlock()

	days := domain.Availability(now, mt, bookings)
	windowStart := days[0].Date
	windowEnd := days[len(days)-1].Date

	respDays := make([]DaySlots, len(days))
	for i, day := range days {
		slots := make([]Slot, len(day.Slots))
		for j, slot := range day.Slots {
			status := Available
			if slot.Booked {
				status = Booked
			}
			slots[j] = Slot{
				StartAt: domain.ToMoscow(slot.StartAt),
				EndAt:   domain.ToMoscow(slot.EndAt),
				Status:  status,
			}
		}
		respDays[i] = DaySlots{
			Date:  openapi_types.Date{Time: day.Date},
			Slots: slots,
		}
	}

	writeJSON(w, http.StatusOK, SlotAvailability{
		MeetingTypeId: mt.ID,
		WindowStart:   openapi_types.Date{Time: windowStart},
		WindowEnd:     openapi_types.Date{Time: windowEnd},
		Timezone:      EuropeMoscow,
		Days:          respDays,
	})
}

type createBookingRaw struct {
	MeetingTypeID *string         `json:"meetingTypeId"`
	GuestName     *string         `json:"guestName"`
	GuestEmail    *string         `json:"guestEmail"`
	Topic         *string         `json:"topic"`
	StartAt       json.RawMessage `json:"startAt"`
}

func derefString(value *string) string {
	if value == nil {
		return ""
	}
	return *value
}

func optionalString(value string) *string {
	if value == "" {
		return nil
	}
	return &value
}

func bookingFromDomain(b domain.Booking) Booking {
	return Booking{
		Id:            b.ID,
		MeetingTypeId: b.MeetingTypeID,
		GuestName:     b.GuestName,
		GuestEmail:    b.GuestEmail,
		Topic:         optionalString(b.Topic),
		StartAt:       domain.ToMoscow(b.StartAt),
		EndAt:         domain.ToMoscow(b.EndAt),
		CreatedAt:     domain.ToMoscow(b.CreatedAt),
	}
}

func (s *Server) CreateBooking(w http.ResponseWriter, r *http.Request) {
	var req createBookingRaw
	if err := readJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, ValidationError, "Некорректный JSON в теле запроса.", nil)
		return
	}

	fieldErrors := make(map[string]string)
	meetingTypeID := derefString(req.MeetingTypeID)
	if strings.TrimSpace(meetingTypeID) == "" {
		fieldErrors["meetingTypeId"] = "Укажите тип встречи."
	}

	guestName, guestEmail, guestErrors := domain.ValidateBookingGuest(domain.BookingGuestInput{
		GuestName:  derefString(req.GuestName),
		GuestEmail: derefString(req.GuestEmail),
	})
	for field, message := range guestErrors {
		fieldErrors[field] = message
	}

	topic, topicErrors := domain.ValidateBookingTopic(derefString(req.Topic))
	for field, message := range topicErrors {
		fieldErrors[field] = message
	}

	var startAt time.Time
	if len(req.StartAt) == 0 {
		fieldErrors["startAt"] = "Укажите время старта."
	} else if err := json.Unmarshal(req.StartAt, &startAt); err != nil {
		fieldErrors["startAt"] = "Неверный формат времени старта (ожидается RFC3339)."
	}

	if len(fieldErrors) > 0 {
		writeError(w, http.StatusBadRequest, ValidationError, "Проверьте заполнение полей.", fieldErrors)
		return
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	mt, ok := s.findMeetingType(meetingTypeID)
	if !ok {
		writeError(w, http.StatusNotFound, MeetingTypeNotFound, "Тип встречи не найден.", nil)
		return
	}

	now := s.now()
	if err := domain.ValidateBookingStart(now, startAt, mt.DurationMinutes); err != nil {
		writeError(w, http.StatusBadRequest, ValidationError, "Проверьте заполнение полей.", map[string]string{
			"startAt": err.Error(),
		})
		return
	}

	normalizedStart := domain.ToMoscow(startAt)
	endAt := normalizedStart.Add(time.Duration(mt.DurationMinutes) * time.Minute)
	createdAt := domain.ToMoscow(now)

	for _, existing := range s.bookings {
		if domain.IntervalsOverlap(normalizedStart, endAt, existing.StartAt, existing.EndAt) {
			writeError(w, http.StatusConflict, SlotConflict, "Это время уже занято. Выберите другой слот.", nil)
			return
		}
	}

	s.nextBookingID++
	booking := domain.Booking{
		ID:            fmt.Sprintf("booking-%d", s.nextBookingID),
		MeetingTypeID: mt.ID,
		GuestName:     guestName,
		GuestEmail:    guestEmail,
		Topic:         topic,
		StartAt:       normalizedStart,
		EndAt:         endAt,
		CreatedAt:     createdAt,
	}
	s.bookings = append(s.bookings, booking)
	writeJSON(w, http.StatusCreated, bookingFromDomain(booking))
}

func (s *Server) ListOwnerBookings(w http.ResponseWriter, _ *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()

	now := s.now()
	upcoming := make([]domain.Booking, 0)
	for _, booking := range s.bookings {
		if booking.EndAt.After(now) {
			upcoming = append(upcoming, booking)
		}
	}
	sort.SliceStable(upcoming, func(i, j int) bool {
		return upcoming[i].StartAt.Before(upcoming[j].StartAt)
	})

	out := make([]OwnerBooking, len(upcoming))
	for i, booking := range upcoming {
		meetingType, _ := s.findMeetingType(booking.MeetingTypeID)
		out[i] = OwnerBooking{
			Id:              booking.ID,
			MeetingTypeId:   booking.MeetingTypeID,
			MeetingTypeName: meetingType.Name,
			DurationMinutes: int32(meetingType.DurationMinutes),
			GuestName:       booking.GuestName,
			GuestEmail:      booking.GuestEmail,
			Topic:           optionalString(booking.Topic),
			StartAt:         domain.ToMoscow(booking.StartAt),
			EndAt:           domain.ToMoscow(booking.EndAt),
			CreatedAt:       domain.ToMoscow(booking.CreatedAt),
		}
	}
	writeJSON(w, http.StatusOK, out)
}
