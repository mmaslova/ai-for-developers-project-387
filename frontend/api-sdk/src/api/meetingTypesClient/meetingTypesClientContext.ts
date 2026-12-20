import {
  type Client,
  type ClientOptions,
  getClient,
} from "@typespec/ts-http-runtime";

export interface MeetingTypesClientContext extends Client {

}export interface MeetingTypesClientOptions extends ClientOptions {

}export function createMeetingTypesClientContext(
  endpoint: string,
  options?: MeetingTypesClientOptions,
): MeetingTypesClientContext {
  const params: Record<string, any> = {
    endpoint: endpoint
  };
  const resolvedEndpoint = "{endpoint}".replace(/{([^}]+)}/g, (_, key) =>
    key in params ? String(params[key]) : (() => { throw new Error(`Missing parameter: ${key}`); })()
  );;return getClient(resolvedEndpoint,{
    ...options
  })
}
