package domain

import "time"

// MoscowLocation is the fixed Europe/Moscow offset (UTC+3, no DST).
var MoscowLocation = time.FixedZone("Europe/Moscow", 3*60*60)

// ValidationError is a user-facing validation failure for a request field.
type ValidationError struct {
	Message string
}

func (e *ValidationError) Error() string {
	return e.Message
}

// DaySlots contains candidate slots for one day of the booking window.
type DaySlots struct {
	Date  time.Time
	Slots []Slot
}

// ToMoscow converts a moment to Moscow time.
func ToMoscow(t time.Time) time.Time {
	return t.In(MoscowLocation)
}

// StartOfDay returns Moscow midnight for the date of t.
func StartOfDay(t time.Time) time.Time {
	local := ToMoscow(t)
	return time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, MoscowLocation)
}

// BookingWindowDates returns the 30 calendar dates of the current booking window.
func BookingWindowDates(now time.Time) []time.Time {
	today := StartOfDay(now)
	dates := make([]time.Time, 0, BookingWindowDays)
	for i := 0; i < BookingWindowDays; i++ {
		dates = append(dates, time.Date(today.Year(), today.Month(), today.Day()+i, 0, 0, 0, 0, MoscowLocation))
	}
	return dates
}

// IntervalsOverlap reports whether half-open intervals [aStart, aEnd) and [bStart, bEnd) overlap.
func IntervalsOverlap(aStart, aEnd, bStart, bEnd time.Time) bool {
	return aStart.Before(bEnd) && bStart.Before(aEnd)
}

func workingHoursOn(date time.Time) (time.Time, time.Time) {
	start := time.Date(date.Year(), date.Month(), date.Day(), WorkingStartHour, 0, 0, 0, MoscowLocation)
	end := time.Date(date.Year(), date.Month(), date.Day(), WorkingEndHour, 0, 0, 0, MoscowLocation)
	return start, end
}

// Availability computes slot candidates and their statuses for a meeting type.
func Availability(now time.Time, mt MeetingType, bookings []Booking) []DaySlots {
	localNow := ToMoscow(now)
	dates := BookingWindowDates(localNow)
	duration := time.Duration(mt.DurationMinutes) * time.Minute

	days := make([]DaySlots, 0, len(dates))
	for dayIndex, date := range dates {
		workStart, workEnd := workingHoursOn(date)

		slots := make([]Slot, 0)
		for start := workStart; !start.Add(duration).After(workEnd); start = start.Add(SlotStepMinutes * time.Minute) {
			if dayIndex == 0 && !start.After(localNow) {
				continue
			}
			end := start.Add(duration)
			booked := false
			for _, b := range bookings {
				if IntervalsOverlap(start, end, b.StartAt, b.EndAt) {
					booked = true
					break
				}
			}
			slots = append(slots, Slot{
				StartAt: start,
				EndAt:   end,
				Booked:  booked,
			})
		}
		days = append(days, DaySlots{Date: date, Slots: slots})
	}
	return days
}

// ValidateBookingStart validates a booking start moment against the booking window,
// working hours, 30-minute start grid, and future time.
func ValidateBookingStart(now time.Time, startAt time.Time, durationMinutes int) error {
	local := ToMoscow(startAt)
	localNow := ToMoscow(now)
	today := StartOfDay(localNow)
	startDate := StartOfDay(local)
	windowEnd := time.Date(today.Year(), today.Month(), today.Day()+BookingWindowDays-1, 0, 0, 0, 0, MoscowLocation)

	if startDate.Before(today) || startDate.After(windowEnd) {
		return &ValidationError{Message: "Время старта вне окна записи (30 дней)."}
	}
	if !startAt.After(now) {
		return &ValidationError{Message: "Время старта должно быть в будущем."}
	}

	workStart, workEnd := workingHoursOn(local)
	endAt := local.Add(time.Duration(durationMinutes) * time.Minute)
	if local.Before(workStart) || endAt.After(workEnd) {
		return &ValidationError{Message: "Слот должен полностью помещаться в рабочие часы 09:00–18:00."}
	}

	minutesSinceWorkStart := (local.Hour()-WorkingStartHour)*60 + local.Minute()
	if local.Second() != 0 || local.Nanosecond() != 0 || minutesSinceWorkStart%SlotStepMinutes != 0 {
		return &ValidationError{Message: "Время старта должно быть кратно 30 минутам от 09:00."}
	}
	return nil
}
