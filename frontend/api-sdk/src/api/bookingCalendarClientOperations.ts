import { parse } from "uri-template";
import {
  BookingCalendarClientContext,
} from "./bookingCalendarClientContext.js";
import { createRestError } from "../helpers/error.js";
import type { OperationOptions } from "../helpers/interfaces.js";
import {
  jsonHealthToApplicationTransform,
} from "../models/internal/serializers.js";
import type { Health } from "../models/models.js";

export interface GetHealthOptions extends OperationOptions {}
/**
 * Health check. Stays outside the uniform error format.
 *
 * @param {BookingCalendarClientContext} client
 * @param {GetHealthOptions} [options]
 */
export async function getHealth(
  client: BookingCalendarClientContext,
  options?: GetHealthOptions,
): Promise<Health> {
  const path = parse("/health").expand({});
  const httpRequestOptions = {
    headers: {},
  };
  const response = await client.pathUnchecked(path).get(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 200 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonHealthToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
