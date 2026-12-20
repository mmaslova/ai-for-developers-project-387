import {
  type Client,
  type ClientOptions,
  getClient,
} from "@typespec/ts-http-runtime";

export interface BookingCalendarClientContext extends Client {

}export interface BookingCalendarClientOptions extends ClientOptions {

}export function createBookingCalendarClientContext(
  endpoint: string,
  options?: BookingCalendarClientOptions,
): BookingCalendarClientContext {
  const params: Record<string, any> = {
    endpoint: endpoint
  };
  const resolvedEndpoint = "{endpoint}".replace(/{([^}]+)}/g, (_, key) =>
    key in params ? String(params[key]) : (() => { throw new Error(`Missing parameter: ${key}`); })()
  );;return getClient(resolvedEndpoint,{
    ...options
  })
}
