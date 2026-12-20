import { parse } from "uri-template";
import { BookingsClientContext } from "./bookingsClientContext.js";
import { createRestError } from "../../helpers/error.js";
import type { OperationOptions } from "../../helpers/interfaces.js";
import {
  jsonBookingToApplicationTransform,
  jsonCreateBookingRequestToTransportTransform,
  jsonErrorResponseToApplicationTransform,
} from "../../models/internal/serializers.js";
import {
  type Booking,
  CreateBookingRequest,
  type ErrorResponse,
} from "../../models/models.js";

export interface CreateBookingOptions extends OperationOptions {}
/**
 * Create a booking; server revalidates all rules atomically.
 *
 * @param {BookingsClientContext} client
 * @param {CreateBookingRequest} body
 * @param {CreateBookingOptions} [options]
 */
export async function createBooking(
  client: BookingsClientContext,
  body: CreateBookingRequest,
  options?: CreateBookingOptions,
): Promise<Booking | ErrorResponse> {
  const path = parse("/bookings").expand({});
  const httpRequestOptions = {
    headers: {},body: jsonCreateBookingRequestToTransportTransform(body),
  };
  const response = await client.pathUnchecked(path).post(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 201 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonBookingToApplicationTransform(response.body)!;
  }
  if (+response.status === 400 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  if (+response.status === 404 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  if (+response.status === 409 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  if (+response.status === 500 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
