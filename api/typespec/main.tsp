import "@typespec/http";
import "@typespec/openapi";

using Http;
using OpenAPI;

@service(#{ title: "Call Booking Calendar API" })
@info(#{ version: "0.1.0" })
@doc("Call booking calendar service: the owner publishes meeting types, guests book available slots.")
namespace BookingCalendar;

@doc("Health check response.")
model Health {
  status: "ok";
}

@doc("A published meeting type.")
model MeetingType {
  @doc("Stable owner-defined identifier: 1–64 chars, Latin letters, digits, '-' or '_', starting with a letter or digit.")
  @pattern("^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$")
  id: string;

  @doc("Meeting type name after trim.")
  @minLength(1)
  @maxLength(100)
  name: string;

  @doc("Meeting type description after trim.")
  @minLength(1)
  @maxLength(1000)
  description: string;

  @doc("Slot duration in minutes; 1–540 inclusive, no requirement to be a multiple of 30.")
  @minValue(1)
  @maxValue(540)
  durationMinutes: int32;
}

@doc("Request to create a meeting type.")
model CreateMeetingTypeRequest {
  @doc("Stable owner-defined identifier: 1–64 chars, Latin letters, digits, '-' or '_', starting with a letter or digit.")
  @pattern("^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$")
  id: string;

  @doc("Meeting type name; required after trim, 1–100 chars.")
  @minLength(1)
  @maxLength(100)
  name: string;

  @doc("Meeting type description; required after trim, 1–1000 chars.")
  @minLength(1)
  @maxLength(1000)
  description: string;

  @doc("Slot duration in minutes; integer 1–540 inclusive, no requirement to be a multiple of 30.")
  @minValue(1)
  @maxValue(540)
  durationMinutes: int32;
}

@doc("Stored booking with guest data.")
model Booking {
  @doc("Server-generated unique booking identifier.")
  id: string;

  @doc("Identifier of the booked meeting type.")
  meetingTypeId: string;

  @doc("Guest name after trim.")
  @minLength(1)
  @maxLength(100)
  guestName: string;

  @doc("Guest email after trim; local part, '@' and domain with a dot; max 254 chars; case is preserved.")
  @minLength(3)
  @maxLength(254)
  guestEmail: string;

  @doc("Optional guest-provided meeting topic after trim; absent when not specified; max 200 Unicode characters after trim.")
  @maxLength(200)
  topic?: string;

  @doc("Moscow time with +03:00 offset. Client may send any RFC3339 offset.")
  startAt: offsetDateTime;

  @doc("Computed by the server as startAt + durationMinutes of the meeting type.")
  endAt: offsetDateTime;

  @doc("Set by the server when the booking is created.")
  createdAt: offsetDateTime;
}

@doc("Owner-facing booking list item: full booking fields plus flat meeting type fields.")
model OwnerBooking {
  ...Booking;

  @doc("Name of the related meeting type.")
  meetingTypeName: string;

  @doc("Duration of the related meeting type in minutes.")
  @minValue(1)
  @maxValue(540)
  durationMinutes: int32;
}

@doc("Request to create a booking.")
model CreateBookingRequest {
  @doc("Identifier of an existing meeting type.")
  meetingTypeId: string;

  @doc("Guest name; required after trim, 1–100 chars.")
  @minLength(1)
  @maxLength(100)
  guestName: string;

  @doc("Guest email; required after trim, local part, '@' and domain with a dot; max 254 chars.")
  @minLength(3)
  @maxLength(254)
  guestEmail: string;

  @doc("Optional meeting topic; leading and trailing spaces are trimmed, empty or whitespace-only is treated as absent; max 200 Unicode characters after trim.")
  @maxLength(200)
  topic?: string;

  @doc("Start in RFC3339 with any offset; must be on the 30-minute grid from 09:00 Moscow, fit working hours 09:00–18:00, fall into the current 14-day booking window and be strictly in the future.")
  startAt: offsetDateTime;
}

@doc("Slot availability status.")
enum SlotStatus {
  available: "available",
  booked: "booked",
}

@doc("A candidate slot for a meeting type.")
model Slot {
  @doc("Start in RFC3339 with Moscow offset +03:00.")
  startAt: offsetDateTime;

  @doc("End computed as startAt + durationMinutes, in RFC3339 with Moscow offset +03:00.")
  endAt: offsetDateTime;

  @doc("Availability status computed by the server.")
  status: SlotStatus;
}

@doc("Slots for one day of the booking window.")
model DaySlots {
  @doc("Calendar date in YYYY-MM-DD format.")
  date: plainDate;

  @doc("Candidate slots for this day in chronological order; empty if none fit.")
  slots: Slot[];
}

@doc("Slot availability for a meeting type over the current 14-day booking window.")
model SlotAvailability {
  @doc("Identifier of the requested meeting type.")
  meetingTypeId: string;

  @doc("First day of the 14-day booking window in YYYY-MM-DD format.")
  windowStart: plainDate;

  @doc("Last day of the 14-day booking window in YYYY-MM-DD format.")
  windowEnd: plainDate;

  @doc("Timezone used for the booking window and slot times.")
  timezone: "Europe/Moscow";

  @doc("14 days in chronological order, including weekends and holidays.")
  days: DaySlots[];
}

@doc("Machine-readable API error codes.")
enum ErrorCode {
  validation_error: "validation_error",
  meeting_type_not_found: "meeting_type_not_found",
  meeting_type_exists: "meeting_type_exists",
  slot_conflict: "slot_conflict",
  internal_error: "internal_error",
}

@doc("Uniform error payload used by all endpoints except /health.")
model ErrorDetail {
  @doc("Stable machine-readable error code.")
  code: ErrorCode;

  @doc("Human-readable Russian message for the user.")
  message: string;

  @doc("Optional field errors keyed by request field name.")
  fieldErrors?: Record<string>;
}

@doc("Uniform JSON error envelope.")
@error
model ErrorResponse {
  error: ErrorDetail;
}

model HealthResponse {
  @statusCode statusCode: 200;
  @body body: Health;
}

model MeetingTypesResponse {
  @statusCode statusCode: 200;
  @body body: MeetingType[];
}

model MeetingTypeCreatedResponse {
  @statusCode statusCode: 201;
  @body body: MeetingType;
}

model SlotAvailabilityResponse {
  @statusCode statusCode: 200;
  @body body: SlotAvailability;
}

model BookingCreatedResponse {
  @statusCode statusCode: 201;
  @body body: Booking;
}

model OwnerBookingsResponse {
  @statusCode statusCode: 200;
  @body body: OwnerBooking[];
}

model ValidationErrorResponse {
  @statusCode statusCode: 400;
  @body body: ErrorResponse;
}

model MeetingTypeNotFoundResponse {
  @statusCode statusCode: 404;
  @body body: ErrorResponse;
}

model MeetingTypeExistsResponse {
  @statusCode statusCode: 409;
  @body body: ErrorResponse;
}

model SlotConflictResponse {
  @statusCode statusCode: 409;
  @body body: ErrorResponse;
}

model InternalErrorResponse {
  @statusCode statusCode: 500;
  @body body: ErrorResponse;
}

@route("/health")
@get
@operationId("getHealth")
@doc("Health check. Stays outside the uniform error format.")
op getHealth(): HealthResponse;

@route("/meeting-types")
namespace MeetingTypes {
  @get
  @operationId("listMeetingTypes")
  @doc("List meeting types in creation order.")
  op listMeetingTypes(): MeetingTypesResponse | InternalErrorResponse;

  @post
  @operationId("createMeetingType")
  @doc("Create a meeting type.")
  op createMeetingType(
    @body body: CreateMeetingTypeRequest,
  ): MeetingTypeCreatedResponse | ValidationErrorResponse | MeetingTypeExistsResponse | InternalErrorResponse;

  @route("/{meetingTypeId}/slots")
  @get
  @operationId("getMeetingTypeSlots")
  @doc("Get slot availability for a meeting type over the current 14-day booking window.")
  op getMeetingTypeSlots(
    @path meetingTypeId: string,
  ): SlotAvailabilityResponse | MeetingTypeNotFoundResponse | InternalErrorResponse;
}

@route("/bookings")
namespace Bookings {
  @post
  @operationId("createBooking")
  @doc("Create a booking; server revalidates all rules atomically.")
  op createBooking(
    @body body: CreateBookingRequest,
  ):
    | BookingCreatedResponse
    | ValidationErrorResponse
    | MeetingTypeNotFoundResponse
    | SlotConflictResponse
    | InternalErrorResponse;
}

@route("/owner/bookings")
namespace OwnerBookings {
  @get
  @operationId("listOwnerBookings")
  @doc("List upcoming bookings for the owner with full booking and flat meeting type fields.")
  op listOwnerBookings(): OwnerBookingsResponse | InternalErrorResponse;
}
