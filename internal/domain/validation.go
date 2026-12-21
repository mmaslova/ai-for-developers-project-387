package domain

import (
	"regexp"
	"strings"
	"unicode/utf8"
)

var meetingTypeIDPattern = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$`)

// MeetingTypeInput holds raw meeting type fields before normalization.
type MeetingTypeInput struct {
	ID              string
	Name            string
	Description     string
	DurationMinutes int
}

// ValidateMeetingType validates and normalizes a meeting type.
// It returns the normalized meeting type and field errors keyed by request field name.
func ValidateMeetingType(in MeetingTypeInput) (MeetingType, map[string]string) {
	fieldErrors := make(map[string]string)

	id := in.ID
	switch {
	case id == "":
		fieldErrors["id"] = "Укажите идентификатор типа встречи."
	case strings.ContainsAny(id, " \t\r\n"):
		fieldErrors["id"] = "Идентификатор не должен содержать пробелы."
	case len(id) > MaxMeetingTypeIDLen:
		fieldErrors["id"] = "Идентификатор должен быть не длиннее 64 символов."
	case !meetingTypeIDPattern.MatchString(id):
		fieldErrors["id"] = "Идентификатор: латинские буквы, цифры, «-» или «_», первый символ — буква или цифра."
	}

	name := strings.TrimSpace(in.Name)
	switch {
	case name == "":
		fieldErrors["name"] = "Укажите название типа встречи."
	case utf8.RuneCountInString(name) > MaxMeetingTypeNameLen:
		fieldErrors["name"] = "Название должно быть не длиннее 100 символов."
	}

	description := strings.TrimSpace(in.Description)
	switch {
	case description == "":
		fieldErrors["description"] = "Укажите описание типа встречи."
	case utf8.RuneCountInString(description) > MaxDescriptionLen:
		fieldErrors["description"] = "Описание должно быть не длиннее 1000 символов."
	}

	switch {
	case in.DurationMinutes < MinDurationMinutes:
		fieldErrors["durationMinutes"] = "Длительность должна быть не меньше 1 минуты."
	case in.DurationMinutes > MaxDurationMinutes:
		fieldErrors["durationMinutes"] = "Длительность должна быть не больше 540 минут."
	}

	if len(fieldErrors) > 0 {
		return MeetingType{}, fieldErrors
	}

	return MeetingType{
		ID:              id,
		Name:            name,
		Description:     description,
		DurationMinutes: in.DurationMinutes,
	}, nil
}

// BookingGuestInput holds raw guest fields before normalization.
type BookingGuestInput struct {
	GuestName  string
	GuestEmail string
}

func validateGuestEmail(email string) bool {
	if email == "" || utf8.RuneCountInString(email) > MaxGuestEmailLen {
		return false
	}
	if strings.ContainsAny(email, " \t\r\n") {
		return false
	}
	if strings.Count(email, "@") != 1 {
		return false
	}
	local, domainPart, found := strings.Cut(email, "@")
	if !found || local == "" || domainPart == "" {
		return false
	}
	if !strings.Contains(domainPart, ".") || strings.HasPrefix(domainPart, ".") || strings.HasSuffix(domainPart, ".") || strings.Contains(domainPart, "..") {
		return false
	}
	return true
}

// ValidateBookingGuest validates and normalizes guest name and email.
func ValidateBookingGuest(in BookingGuestInput) (string, string, map[string]string) {
	fieldErrors := make(map[string]string)

	name := strings.TrimSpace(in.GuestName)
	switch {
	case name == "":
		fieldErrors["guestName"] = "Укажите имя гостя."
	case utf8.RuneCountInString(name) > MaxGuestNameLen:
		fieldErrors["guestName"] = "Имя должно быть не длиннее 100 символов."
	}

	email := strings.TrimSpace(in.GuestEmail)
	switch {
	case email == "":
		fieldErrors["guestEmail"] = "Укажите email гостя."
	case !validateGuestEmail(email):
		fieldErrors["guestEmail"] = "Укажите корректный email (например, name@example.com)."
	}

	if len(fieldErrors) > 0 {
		return "", "", fieldErrors
	}
	return name, email, nil
}

// ValidateBookingTopic validates and normalizes the optional booking topic.
func ValidateBookingTopic(raw string) (string, map[string]string) {
	topic := strings.TrimSpace(raw)
	if topic == "" {
		return "", nil
	}
	if utf8.RuneCountInString(topic) > MaxTopicLen {
		return "", map[string]string{"topic": "Тема встречи должна быть не длиннее 200 символов."}
	}
	return topic, nil
}
