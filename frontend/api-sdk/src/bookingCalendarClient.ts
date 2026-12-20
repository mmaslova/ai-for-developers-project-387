import {
  type BookingCalendarClientContext,
  type BookingCalendarClientOptions,
  createBookingCalendarClientContext,
} from "./api/bookingCalendarClientContext.js";
import {
  getHealth,
  GetHealthOptions,
} from "./api/bookingCalendarClientOperations.js";
import {
  type BookingsClientContext,
  type BookingsClientOptions,
  createBookingsClientContext,
} from "./api/bookingsClient/bookingsClientContext.js";
import {
  createBooking,
  CreateBookingOptions,
} from "./api/bookingsClient/bookingsClientOperations.js";
import {
  createMeetingTypesClientContext,
  type MeetingTypesClientContext,
  type MeetingTypesClientOptions,
} from "./api/meetingTypesClient/meetingTypesClientContext.js";
import {
  createMeetingType,
  CreateMeetingTypeOptions,
  getMeetingTypeSlots,
  GetMeetingTypeSlotsOptions,
  listMeetingTypes,
  ListMeetingTypesOptions,
} from "./api/meetingTypesClient/meetingTypesClientOperations.js";
import {
  createOwnerBookingsClientContext,
  type OwnerBookingsClientContext,
  type OwnerBookingsClientOptions,
} from "./api/ownerBookingsClient/ownerBookingsClientContext.js";
import {
  listOwnerBookings,
  ListOwnerBookingsOptions,
} from "./api/ownerBookingsClient/ownerBookingsClientOperations.js";
import {
  CreateBookingRequest,
  CreateMeetingTypeRequest,
} from "./models/models.js";

export class BookingCalendarClient {
  #context: BookingCalendarClientContext
  meetingTypesClient: MeetingTypesClient;
  bookingsClient: BookingsClient;
  ownerBookingsClient: OwnerBookingsClient
  constructor(endpoint: string, options?: BookingCalendarClientOptions) {
    this.#context = createBookingCalendarClientContext(endpoint, options);
    this.meetingTypesClient = new MeetingTypesClient(endpoint, options);;this
      .bookingsClient = new BookingsClient(endpoint, options);;this
      .ownerBookingsClient = new OwnerBookingsClient(endpoint, options);
  }
  /**
   * Health check. Stays outside the uniform error format.
   *
   * @param {GetHealthOptions} [options]
   */
  async getHealth(options?: GetHealthOptions) {
    return getHealth(this.#context, options);
  }
}
export class OwnerBookingsClient {
  #context: OwnerBookingsClientContext
  constructor(endpoint: string, options?: OwnerBookingsClientOptions) {
    this.#context = createOwnerBookingsClientContext(endpoint, options);

  }
  /**
   * List upcoming bookings for the owner with full booking and flat meeting
   * type fields.
   *
   * @param {ListOwnerBookingsOptions} [options]
   */
  async listOwnerBookings(options?: ListOwnerBookingsOptions) {
    return listOwnerBookings(this.#context, options);
  }
}
export class BookingsClient {
  #context: BookingsClientContext
  constructor(endpoint: string, options?: BookingsClientOptions) {
    this.#context = createBookingsClientContext(endpoint, options);

  }
  /**
   * Create a booking; server revalidates all rules atomically.
   *
   * @param {CreateBookingRequest} body
   * @param {CreateBookingOptions} [options]
   */
  async createBooking(
    body: CreateBookingRequest,
    options?: CreateBookingOptions,
  ) {
    return createBooking(this.#context, body, options);
  }
}
export class MeetingTypesClient {
  #context: MeetingTypesClientContext
  constructor(endpoint: string, options?: MeetingTypesClientOptions) {
    this.#context = createMeetingTypesClientContext(endpoint, options);

  }
  /**
   * List meeting types in creation order.
   *
   * @param {ListMeetingTypesOptions} [options]
   */
  async listMeetingTypes(options?: ListMeetingTypesOptions) {
    return listMeetingTypes(this.#context, options);
  };
  /**
   * Create a meeting type.
   *
   * @param {CreateMeetingTypeRequest} body
   * @param {CreateMeetingTypeOptions} [options]
   */
  async createMeetingType(
    body: CreateMeetingTypeRequest,
    options?: CreateMeetingTypeOptions,
  ) {
    return createMeetingType(this.#context, body, options);
  };
  /**
   * Get slot availability for a meeting type over the current 30-day booking
   * window.
   *
   * @param {string} meetingTypeId
   * @param {GetMeetingTypeSlotsOptions} [options]
   */
  async getMeetingTypeSlots(
    meetingTypeId: string,
    options?: GetMeetingTypeSlotsOptions,
  ) {
    return getMeetingTypeSlots(this.#context, meetingTypeId, options);
  }
}
