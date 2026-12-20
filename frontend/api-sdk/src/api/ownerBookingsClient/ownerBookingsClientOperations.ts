import { parse } from "uri-template";
import { OwnerBookingsClientContext } from "./ownerBookingsClientContext.js";
import { createRestError } from "../../helpers/error.js";
import type { OperationOptions } from "../../helpers/interfaces.js";
import {
  jsonArrayOwnerBookingToApplicationTransform,
  jsonErrorResponseToApplicationTransform,
} from "../../models/internal/serializers.js";
import type { ErrorResponse, OwnerBooking } from "../../models/models.js";

export interface ListOwnerBookingsOptions extends OperationOptions {}
/**
 * List upcoming bookings for the owner with full booking and flat meeting type
 * fields.
 *
 * @param {OwnerBookingsClientContext} client
 * @param {ListOwnerBookingsOptions} [options]
 */
export async function listOwnerBookings(
  client: OwnerBookingsClientContext,
  options?: ListOwnerBookingsOptions,
): Promise<Array<OwnerBooking> | ErrorResponse> {
  const path = parse("/owner/bookings").expand({});
  const httpRequestOptions = {
    headers: {},
  };
  const response = await client.pathUnchecked(path).get(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 200 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonArrayOwnerBookingToApplicationTransform(response.body)!;
  }
  if (+response.status === 500 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
