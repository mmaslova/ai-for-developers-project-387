package domain

import "time"

const (
	MaxMeetingTypeIDLen   = 64
	MaxMeetingTypeNameLen = 100
	MaxDescriptionLen     = 1000
	MinDurationMinutes    = 1
	MaxDurationMinutes    = 540

	MaxGuestNameLen  = 100
	MaxGuestEmailLen = 254
	MaxTopicLen      = 200

	WorkingStartHour  = 9
	WorkingEndHour    = 18
	SlotStepMinutes   = 30
	BookingWindowDays = 14
)

// MeetingType is a published meeting type.
type MeetingType struct {
	ID              string
	Name            string
	Description     string
	DurationMinutes int
}

// Booking is a stored booking with guest data.
type Booking struct {
	ID            string
	MeetingTypeID string
	GuestName     string
	GuestEmail    string
	Topic         string
	StartAt       time.Time
	EndAt         time.Time
	CreatedAt     time.Time
}

// Slot is a candidate slot for a meeting type.
type Slot struct {
	StartAt time.Time
	EndAt   time.Time
	Booked  bool
}
