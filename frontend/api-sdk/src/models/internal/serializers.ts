import type {
  Booking,
  CreateBookingRequest,
  CreateMeetingTypeRequest,
  DaySlots,
  ErrorDetail,
  ErrorResponse,
  Health,
  MeetingType,
  OwnerBooking,
  Slot,
  SlotAvailability,
} from "../models.js";

export function decodeBase64(value: string): Uint8Array | undefined {
  if(!value) {
    return value as any;
  }
  // Normalize Base64URL to Base64
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
    .padEnd(value.length + (4 - (value.length % 4)) % 4, '=');

  return new Uint8Array(Buffer.from(base64, 'base64'));
}export function encodeUint8Array(
  value: Uint8Array | undefined | null,
  encoding: BufferEncoding,
): string | undefined {
  if (!value) {
    return value as any;
  }
  return Buffer.from(value).toString(encoding);
}export function dateDeserializer(date?: string | null): Date {
  if (!date) {
    return date as any;
  }

  return new Date(date);
}export function dateRfc7231Deserializer(date?: string | null): Date {
  if (!date) {
    return date as any;
  }

  return new Date(date);
}export function dateRfc3339Serializer(date?: Date | null): string {
  if (!date) {
    return date as any
  }

  return date.toISOString();
}export function dateRfc7231Serializer(date?: Date | null): string {
  if (!date) {
    return date as any;
  }

  return date.toUTCString();
}export function dateUnixTimestampSerializer(date?: Date | null): number {
  if (!date) {
    return date as any;
  }

  return Math.floor(date.getTime() / 1000);
}export function dateUnixTimestampDeserializer(date?: number | null): Date {
  if (!date) {
    return date as any;
  }

  return new Date(date * 1000);
}export function createBookingPayloadToTransport(
  payload: CreateBookingRequest,
) {
  return jsonCreateBookingRequestToTransportTransform(payload)!;
}export function createMeetingTypePayloadToTransport(
  payload: CreateMeetingTypeRequest,
) {
  return jsonCreateMeetingTypeRequestToTransportTransform(payload)!;
}export function jsonArrayMeetingTypeToTransportTransform(
  items_?: Array<MeetingType> | null,
): any {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonMeetingTypeToTransportTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonArrayMeetingTypeToApplicationTransform(
  items_?: any,
): Array<MeetingType> {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonMeetingTypeToApplicationTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonMeetingTypeToTransportTransform(
  input_?: MeetingType | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,name: input_.name,description: input_.description,durationMinutes: input_.durationMinutes
  }!;
}export function jsonMeetingTypeToApplicationTransform(
  input_?: any,
): MeetingType {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,name: input_.name,description: input_.description,durationMinutes: input_.durationMinutes
  }!;
}export function jsonErrorResponseToTransportTransform(
  input_?: ErrorResponse | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    error: jsonErrorDetailToTransportTransform(input_.error)
  }!;
}export function jsonErrorResponseToApplicationTransform(
  input_?: any,
): ErrorResponse {
  if(!input_) {
    return input_ as any;
  }
    return {
    error: jsonErrorDetailToApplicationTransform(input_.error)
  }!;
}export function jsonErrorDetailToTransportTransform(
  input_?: ErrorDetail | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    code: input_.code,message: input_.message,fieldErrors: jsonRecordStringToTransportTransform(input_.fieldErrors)
  }!;
}export function jsonErrorDetailToApplicationTransform(
  input_?: any,
): ErrorDetail {
  if(!input_) {
    return input_ as any;
  }
    return {
    code: input_.code,message: input_.message,fieldErrors: jsonRecordStringToApplicationTransform(input_.fieldErrors)
  }!;
}export function jsonRecordStringToTransportTransform(
  items_?: Record<string, any> | null,
): any {
  if(!items_) {
    return items_ as any;
  }

  const _transformedRecord: any = {};

  for (const [key, value] of Object.entries(items_ ?? {})) {
    const transformedItem = value as any;
    _transformedRecord[key] = transformedItem;
  }

  return _transformedRecord;
}export function jsonRecordStringToApplicationTransform(
  items_?: any,
): Record<string, any> {
  if(!items_) {
    return items_ as any;
  }

  const _transformedRecord: any = {};

  for (const [key, value] of Object.entries(items_ ?? {})) {
    const transformedItem = value as any;
    _transformedRecord[key] = transformedItem;
  }

  return _transformedRecord;
}export function jsonCreateMeetingTypeRequestToTransportTransform(
  input_?: CreateMeetingTypeRequest | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,name: input_.name,description: input_.description,durationMinutes: input_.durationMinutes
  }!;
}export function jsonCreateMeetingTypeRequestToApplicationTransform(
  input_?: any,
): CreateMeetingTypeRequest {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,name: input_.name,description: input_.description,durationMinutes: input_.durationMinutes
  }!;
}export function jsonSlotAvailabilityToTransportTransform(
  input_?: SlotAvailability | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    meetingTypeId: input_.meetingTypeId,windowStart: input_.windowStart,windowEnd: input_.windowEnd,timezone: input_.timezone,days: jsonArrayDaySlotsToTransportTransform(input_.days)
  }!;
}export function jsonSlotAvailabilityToApplicationTransform(
  input_?: any,
): SlotAvailability {
  if(!input_) {
    return input_ as any;
  }
    return {
    meetingTypeId: input_.meetingTypeId,windowStart: input_.windowStart,windowEnd: input_.windowEnd,timezone: input_.timezone,days: jsonArrayDaySlotsToApplicationTransform(input_.days)
  }!;
}export function jsonArrayDaySlotsToTransportTransform(
  items_?: Array<DaySlots> | null,
): any {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonDaySlotsToTransportTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonArrayDaySlotsToApplicationTransform(
  items_?: any,
): Array<DaySlots> {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonDaySlotsToApplicationTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonDaySlotsToTransportTransform(
  input_?: DaySlots | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    date: input_.date,slots: jsonArraySlotToTransportTransform(input_.slots)
  }!;
}export function jsonDaySlotsToApplicationTransform(input_?: any): DaySlots {
  if(!input_) {
    return input_ as any;
  }
    return {
    date: input_.date,slots: jsonArraySlotToApplicationTransform(input_.slots)
  }!;
}export function jsonArraySlotToTransportTransform(
  items_?: Array<Slot> | null,
): any {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonSlotToTransportTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonArraySlotToApplicationTransform(
  items_?: any,
): Array<Slot> {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonSlotToApplicationTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonSlotToTransportTransform(input_?: Slot | null): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    startAt: input_.startAt,endAt: input_.endAt,status: input_.status
  }!;
}export function jsonSlotToApplicationTransform(input_?: any): Slot {
  if(!input_) {
    return input_ as any;
  }
    return {
    startAt: input_.startAt,endAt: input_.endAt,status: input_.status
  }!;
}export function jsonCreateBookingRequestToTransportTransform(
  input_?: CreateBookingRequest | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    meetingTypeId: input_.meetingTypeId,guestName: input_.guestName,guestEmail: input_.guestEmail,topic: input_.topic,startAt: input_.startAt
  }!;
}export function jsonCreateBookingRequestToApplicationTransform(
  input_?: any,
): CreateBookingRequest {
  if(!input_) {
    return input_ as any;
  }
    return {
    meetingTypeId: input_.meetingTypeId,guestName: input_.guestName,guestEmail: input_.guestEmail,topic: input_.topic,startAt: input_.startAt
  }!;
}export function jsonBookingToTransportTransform(input_?: Booking | null): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,meetingTypeId: input_.meetingTypeId,guestName: input_.guestName,guestEmail: input_.guestEmail,topic: input_.topic,startAt: input_.startAt,endAt: input_.endAt,createdAt: input_.createdAt
  }!;
}export function jsonBookingToApplicationTransform(input_?: any): Booking {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,meetingTypeId: input_.meetingTypeId,guestName: input_.guestName,guestEmail: input_.guestEmail,topic: input_.topic,startAt: input_.startAt,endAt: input_.endAt,createdAt: input_.createdAt
  }!;
}export function jsonArrayOwnerBookingToTransportTransform(
  items_?: Array<OwnerBooking> | null,
): any {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonOwnerBookingToTransportTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonArrayOwnerBookingToApplicationTransform(
  items_?: any,
): Array<OwnerBooking> {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonOwnerBookingToApplicationTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonOwnerBookingToTransportTransform(
  input_?: OwnerBooking | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,meetingTypeId: input_.meetingTypeId,guestName: input_.guestName,guestEmail: input_.guestEmail,topic: input_.topic,startAt: input_.startAt,endAt: input_.endAt,createdAt: input_.createdAt,meetingTypeName: input_.meetingTypeName,durationMinutes: input_.durationMinutes
  }!;
}export function jsonOwnerBookingToApplicationTransform(
  input_?: any,
): OwnerBooking {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,meetingTypeId: input_.meetingTypeId,guestName: input_.guestName,guestEmail: input_.guestEmail,topic: input_.topic,startAt: input_.startAt,endAt: input_.endAt,createdAt: input_.createdAt,meetingTypeName: input_.meetingTypeName,durationMinutes: input_.durationMinutes
  }!;
}export function jsonHealthToTransportTransform(input_?: Health | null): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    status: input_.status
  }!;
}export function jsonHealthToApplicationTransform(input_?: any): Health {
  if(!input_) {
    return input_ as any;
  }
    return {
    status: input_.status
  }!;
}
