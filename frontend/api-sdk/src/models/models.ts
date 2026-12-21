/**
 * A sequence of textual characters.
 */
export type String = string;
/**
 * A published meeting type.
 */
export interface MeetingType {
  /**
   * Stable owner-defined identifier: 1–64 chars, Latin letters, digits, '-' or '_', starting with a letter or digit.
   */
  id: string;
  /**
   * Meeting type name after trim.
   */
  name: string;
  /**
   * Meeting type description after trim.
   */
  description: string;
  /**
   * Slot duration in minutes; 1–540 inclusive, no requirement to be a multiple of 30.
   */
  durationMinutes: number;
}
/**
 * A 32-bit integer. (`-2,147,483,648` to `2,147,483,647`)
 */
export type Int32 = number;
/**
 * A 64-bit integer. (`-9,223,372,036,854,775,808` to `9,223,372,036,854,775,807`)
 */
export type Int64 = bigint;
/**
 * A whole number. This represent any `integer` value possible.
 * It is commonly represented as `BigInteger` in some languages.
 */
export type Integer = number;
/**
 * A numeric type
 */
export type Numeric = number;
/**
 * Uniform JSON error envelope.
 */
export interface ErrorResponse {
  error: ErrorDetail;
}
/**
 * Uniform error payload used by all endpoints except /health.
 */
export interface ErrorDetail {
  /**
   * Stable machine-readable error code.
   */
  code: ErrorCode;
  /**
   * Human-readable Russian message for the user.
   */
  message: string;
  /**
   * Optional field errors keyed by request field name.
   */
  fieldErrors?: Record<string, string>;
}
/**
 * Machine-readable API error codes.
 */
export enum ErrorCode {
  ValidationError = "validation_error",
  MeetingTypeNotFound = "meeting_type_not_found",
  MeetingTypeExists = "meeting_type_exists",
  SlotConflict = "slot_conflict",
  InternalError = "internal_error"
}
/**
 * Request to create a meeting type.
 */
export interface CreateMeetingTypeRequest {
  /**
   * Stable owner-defined identifier: 1–64 chars, Latin letters, digits, '-' or '_', starting with a letter or digit.
   */
  id: string;
  /**
   * Meeting type name; required after trim, 1–100 chars.
   */
  name: string;
  /**
   * Meeting type description; required after trim, 1–1000 chars.
   */
  description: string;
  /**
   * Slot duration in minutes; integer 1–540 inclusive, no requirement to be a multiple of 30.
   */
  durationMinutes: number;
}
/**
 * Slot availability for a meeting type over the current 14-day booking window.
 */
export interface SlotAvailability {
  /**
   * Identifier of the requested meeting type.
   */
  meetingTypeId: string;
  /**
   * First day of the 14-day booking window in YYYY-MM-DD format.
   */
  windowStart: string;
  /**
   * Last day of the 14-day booking window in YYYY-MM-DD format.
   */
  windowEnd: string;
  /**
   * Timezone used for the booking window and slot times.
   */
  timezone: "Europe/Moscow";
  /**
   * 14 days in chronological order, including weekends and holidays.
   */
  days: Array<DaySlots>;
}
/**
 * A date on a calendar without a time zone, e.g. "April 10th"
 */
export type PlainDate = string;
/**
 * Slots for one day of the booking window.
 */
export interface DaySlots {
  /**
   * Calendar date in YYYY-MM-DD format.
   */
  date: string;
  /**
   * Candidate slots for this day in chronological order; empty if none fit.
   */
  slots: Array<Slot>;
}
/**
 * A candidate slot for a meeting type.
 */
export interface Slot {
  /**
   * Start in RFC3339 with Moscow offset +03:00.
   */
  startAt: string;
  /**
   * End computed as startAt + durationMinutes, in RFC3339 with Moscow offset +03:00.
   */
  endAt: string;
  /**
   * Availability status computed by the server.
   */
  status: SlotStatus;
}
/**
 * A date and time in a particular time zone, e.g. "April 10th at 3:00am in PST"
 */
export type OffsetDateTime = string;
/**
 * Slot availability status.
 */
export enum SlotStatus {
  Available = "available",
  Booked = "booked"
}
/**
 * Request to create a booking.
 */
export interface CreateBookingRequest {
  /**
   * Identifier of an existing meeting type.
   */
  meetingTypeId: string;
  /**
   * Guest name; required after trim, 1–100 chars.
   */
  guestName: string;
  /**
   * Guest email; required after trim, local part, '@' and domain with a dot; max 254 chars.
   */
  guestEmail: string;
  /**
   * Optional meeting topic; leading and trailing spaces are trimmed, empty or whitespace-only is treated as absent; max 200 Unicode characters after trim.
   */
  topic?: string;
  /**
   * Start in RFC3339 with any offset; must be on the 30-minute grid from 09:00 Moscow, fit working hours 09:00–18:00, fall into the current 14-day booking window and be strictly in the future.
   */
  startAt: string;
}
/**
 * Stored booking with guest data.
 */
export interface Booking {
  /**
   * Server-generated unique booking identifier.
   */
  id: string;
  /**
   * Identifier of the booked meeting type.
   */
  meetingTypeId: string;
  /**
   * Guest name after trim.
   */
  guestName: string;
  /**
   * Guest email after trim; local part, '@' and domain with a dot; max 254 chars; case is preserved.
   */
  guestEmail: string;
  /**
   * Optional guest-provided meeting topic after trim; absent when not specified; max 200 Unicode characters after trim.
   */
  topic?: string;
  /**
   * Moscow time with +03:00 offset. Client may send any RFC3339 offset.
   */
  startAt: string;
  /**
   * Computed by the server as startAt + durationMinutes of the meeting type.
   */
  endAt: string;
  /**
   * Set by the server when the booking is created.
   */
  createdAt: string;
}
/**
 * Owner-facing booking list item: full booking fields plus flat meeting type fields.
 */
export interface OwnerBooking {
  /**
   * Server-generated unique booking identifier.
   */
  id: string;
  /**
   * Identifier of the booked meeting type.
   */
  meetingTypeId: string;
  /**
   * Guest name after trim.
   */
  guestName: string;
  /**
   * Guest email after trim; local part, '@' and domain with a dot; max 254 chars; case is preserved.
   */
  guestEmail: string;
  /**
   * Optional guest-provided meeting topic after trim; absent when not specified; max 200 Unicode characters after trim.
   */
  topic?: string;
  /**
   * Moscow time with +03:00 offset. Client may send any RFC3339 offset.
   */
  startAt: string;
  /**
   * Computed by the server as startAt + durationMinutes of the meeting type.
   */
  endAt: string;
  /**
   * Set by the server when the booking is created.
   */
  createdAt: string;
  /**
   * Name of the related meeting type.
   */
  meetingTypeName: string;
  /**
   * Duration of the related meeting type in minutes.
   */
  durationMinutes: number;
}
/**
 * Health check response.
 */
export interface Health {
  status: "ok";
}
