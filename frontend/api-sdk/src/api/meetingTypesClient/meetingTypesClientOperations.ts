import { parse } from "uri-template";
import { MeetingTypesClientContext } from "./meetingTypesClientContext.js";
import { createRestError } from "../../helpers/error.js";
import type { OperationOptions } from "../../helpers/interfaces.js";
import {
  jsonArrayMeetingTypeToApplicationTransform,
  jsonCreateMeetingTypeRequestToTransportTransform,
  jsonErrorResponseToApplicationTransform,
  jsonMeetingTypeToApplicationTransform,
  jsonSlotAvailabilityToApplicationTransform,
} from "../../models/internal/serializers.js";
import {
  CreateMeetingTypeRequest,
  type ErrorResponse,
  type MeetingType,
  type SlotAvailability,
} from "../../models/models.js";

export interface ListMeetingTypesOptions extends OperationOptions {}
/**
 * List meeting types in creation order.
 *
 * @param {MeetingTypesClientContext} client
 * @param {ListMeetingTypesOptions} [options]
 */
export async function listMeetingTypes(
  client: MeetingTypesClientContext,
  options?: ListMeetingTypesOptions,
): Promise<Array<MeetingType> | ErrorResponse> {
  const path = parse("/meeting-types").expand({});
  const httpRequestOptions = {
    headers: {},
  };
  const response = await client.pathUnchecked(path).get(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 200 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonArrayMeetingTypeToApplicationTransform(response.body)!;
  }
  if (+response.status === 500 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
export interface CreateMeetingTypeOptions extends OperationOptions {}
/**
 * Create a meeting type.
 *
 * @param {MeetingTypesClientContext} client
 * @param {CreateMeetingTypeRequest} body
 * @param {CreateMeetingTypeOptions} [options]
 */
export async function createMeetingType(
  client: MeetingTypesClientContext,
  body: CreateMeetingTypeRequest,
  options?: CreateMeetingTypeOptions,
): Promise<MeetingType | ErrorResponse> {
  const path = parse("/meeting-types").expand({});
  const httpRequestOptions = {
    headers: {},body: jsonCreateMeetingTypeRequestToTransportTransform(body),
  };
  const response = await client.pathUnchecked(path).post(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 201 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonMeetingTypeToApplicationTransform(response.body)!;
  }
  if (+response.status === 400 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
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
export interface GetMeetingTypeSlotsOptions extends OperationOptions {}
/**
 * Get slot availability for a meeting type over the current 30-day booking
 * window.
 *
 * @param {MeetingTypesClientContext} client
 * @param {string} meetingTypeId
 * @param {GetMeetingTypeSlotsOptions} [options]
 */
export async function getMeetingTypeSlots(
  client: MeetingTypesClientContext,
  meetingTypeId: string,
  options?: GetMeetingTypeSlotsOptions,
): Promise<SlotAvailability | ErrorResponse> {
  const path = parse("/meeting-types/{meetingTypeId}/slots").expand({
    meetingTypeId: meetingTypeId
  });
  const httpRequestOptions = {
    headers: {},
  };
  const response = await client.pathUnchecked(path).get(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 200 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonSlotAvailabilityToApplicationTransform(response.body)!;
  }
  if (+response.status === 404 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  if (+response.status === 500 && response.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
