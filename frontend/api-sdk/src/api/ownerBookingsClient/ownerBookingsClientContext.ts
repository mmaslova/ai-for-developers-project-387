import {
  type Client,
  type ClientOptions,
  getClient,
} from "@typespec/ts-http-runtime";

export interface OwnerBookingsClientContext extends Client {

}export interface OwnerBookingsClientOptions extends ClientOptions {

}export function createOwnerBookingsClientContext(
  endpoint: string,
  options?: OwnerBookingsClientOptions,
): OwnerBookingsClientContext {
  const params: Record<string, any> = {
    endpoint: endpoint
  };
  const resolvedEndpoint = "{endpoint}".replace(/{([^}]+)}/g, (_, key) =>
    key in params ? String(params[key]) : (() => { throw new Error(`Missing parameter: ${key}`); })()
  );;return getClient(resolvedEndpoint,{
    ...options
  })
}
