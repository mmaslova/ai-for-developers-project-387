import {
  BookingCalendarClient,
  type Booking,
  type CreateBookingRequest,
  type CreateMeetingTypeRequest,
  type ErrorDetail,
  type ErrorResponse,
  type Health,
  type MeetingType,
  type OwnerBooking,
  type SlotAvailability,
} from "@calendar/api-sdk";

import { createFetchHttpClient } from "./fetch-http-client";

export class ApiError extends Error {
  readonly code: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(detail: ErrorDetail) {
    super(detail.message);
    this.name = "ApiError";
    this.code = detail.code;
    this.fieldErrors = detail.fieldErrors;
  }
}

function isErrorResponse(value: unknown): value is ErrorResponse {
  if (typeof value !== "object" || value === null || !("error" in value)) {
    return false;
  }
  const error = (value as { error?: unknown }).error;
  return typeof error === "object" && error !== null && "code" in error && "message" in error;
}

function unwrap<T>(result: T | ErrorResponse): T {
  if (isErrorResponse(result)) {
    throw new ApiError(result.error);
  }
  return result;
}

function createClient() {
  const endpoint = new URL("/api", window.location.origin).toString();
  return new BookingCalendarClient(endpoint, {
    allowInsecureConnection: window.location.protocol === "http:",
    httpClient: createFetchHttpClient(),
    retryOptions: { maxRetries: 0 },
  });
}

export const api = {
  getHealth: (): Promise<Health> => createClient().getHealth(),

  listMeetingTypes: async (): Promise<MeetingType[]> =>
    unwrap(await createClient().meetingTypesClient.listMeetingTypes()),

  createMeetingType: async (payload: CreateMeetingTypeRequest): Promise<MeetingType> =>
    unwrap(await createClient().meetingTypesClient.createMeetingType(payload)),

  getMeetingTypeSlots: async (meetingTypeId: string): Promise<SlotAvailability> =>
    unwrap(await createClient().meetingTypesClient.getMeetingTypeSlots(meetingTypeId)),

  createBooking: async (payload: CreateBookingRequest): Promise<Booking> =>
    unwrap(await createClient().bookingsClient.createBooking(payload)),

  listOwnerBookings: async (): Promise<OwnerBooking[]> =>
    unwrap(await createClient().ownerBookingsClient.listOwnerBookings()),
};
