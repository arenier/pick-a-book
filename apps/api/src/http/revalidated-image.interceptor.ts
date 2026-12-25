import {
  type CallHandler,
  type ExecutionContext,
  HttpStatus,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { type Observable, of, tap } from 'rxjs';

import { canSetHeader, type HeaderWritable } from './writable-response';

/** Kept by the browser alone, and shown again only once the API has said yes. */
const PRIVATE_REVALIDATED_CACHE = 'private, no-cache';

/** What this interceptor reads of a request. */
interface ConditionalRequest {
  readonly path: string;
  readonly headers: { readonly 'if-none-match'?: unknown };
}

/** What it writes of a response. */
interface ConditionalResponse extends HeaderWritable {
  status(code: number): unknown;
}

/**
 * An image never changes under its address, so the browser keeps it — but it asks before showing
 * it again: a device signed out since must be refused (specs/005-authentication, research.md §7).
 * The guards run first, then the answer is a 304, without reading the bucket.
 *
 * The tag is the path itself: it names the scan and the kind of image, and the bytes behind it are
 * written once. So a tag that comes back is enough to answer, even for an image that is gone: it
 * says nothing the browser did not already say.
 *
 * On a success only: an error keeps the `no-store` every answer starts with (`http-boundary.ts`).
 */
@Injectable()
export class RevalidatedImageInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request: unknown = context.switchToHttp().getRequest();
    const response: unknown = context.switchToHttp().getResponse();
    if (!isConditionalRequest(request) || !isConditionalResponse(response)) {
      return next.handle();
    }

    const tag = `"${request.path}"`;
    const allowToKeep = () => {
      response.setHeader('Cache-Control', PRIVATE_REVALIDATED_CACHE);
      response.setHeader('ETag', tag);
    };
    if (names(request.headers['if-none-match'], tag)) {
      allowToKeep();
      response.status(HttpStatus.NOT_MODIFIED);
      return of(null);
    }

    return next.handle().pipe(tap(allowToKeep));
  }
}

/** Whether `If-None-Match` lists the tag. `W/` only says that the bytes were compressed on the way. */
function names(ifNoneMatch: unknown, tag: string): boolean {
  return (
    typeof ifNoneMatch === 'string' &&
    ifNoneMatch.split(',').some((listed) => listed.trim().replace(/^W\//u, '') === tag)
  );
}

function isConditionalRequest(value: unknown): value is ConditionalRequest {
  return (
    typeof value === 'object' &&
    value !== null &&
    'path' in value &&
    typeof value.path === 'string' &&
    'headers' in value &&
    typeof value.headers === 'object' &&
    value.headers !== null
  );
}

function isConditionalResponse(value: unknown): value is ConditionalResponse {
  return canSetHeader(value) && 'status' in value && typeof value.status === 'function';
}
