import {
  createHttpHeaders,
  type HttpClient,
  type PipelineRequest,
  type PipelineResponse,
} from "@typespec/ts-http-runtime";

function resolveBody(body: PipelineRequest["body"]) {
  return typeof body === "function" ? body() : body;
}

function toBodyInit(body: PipelineRequest["body"]): BodyInit | undefined {
  const resolved = resolveBody(body);
  if (resolved === undefined) {
    return undefined;
  }
  if (typeof resolved === "string") {
    return resolved;
  }
  if (
    resolved instanceof Blob ||
    resolved instanceof FormData ||
    resolved instanceof URLSearchParams ||
    resolved instanceof ArrayBuffer ||
    resolved instanceof Uint8Array ||
    resolved instanceof ReadableStream
  ) {
    return resolved as BodyInit;
  }
  return JSON.stringify(resolved);
}

function toFetchHeaders(request: PipelineRequest): Headers {
  const headers = new Headers();
  for (const [name, value] of request.headers) {
    headers.set(name, value);
  }
  return headers;
}

export function createFetchHttpClient(): HttpClient {
  return {
    async sendRequest(request: PipelineRequest): Promise<PipelineResponse> {
      const url = new URL(request.url);
      if (url.protocol !== "https:" && !request.allowInsecureConnection) {
        throw new Error(`Cannot connect to ${request.url} while allowInsecureConnection is false.`);
      }

      const response = await fetch(request.url, {
        method: request.method,
        headers: toFetchHeaders(request),
        body: toBodyInit(request.body),
        credentials: request.withCredentials ? "include" : "same-origin",
        cache: "no-store",
        signal: request.abortSignal,
      });

      const headers = createHttpHeaders();
      response.headers.forEach((value, name) => {
        headers.set(name, value);
      });

      return {
        request,
        status: response.status,
        headers,
        bodyAsText: await response.text(),
      };
    },
  };
}
