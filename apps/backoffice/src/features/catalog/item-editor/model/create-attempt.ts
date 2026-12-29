import { normalizeBackofficeApiError } from '../../../../app/api/backoffice-api-error';

/** Why a keyed create cannot simply be corrected and sent as a new request. */
export type CreateIssue = 'unknown' | 'conflict' | 'denied';

export class UnresolvedCreate extends Error {
  constructor(
    readonly issue: CreateIssue,
    override readonly cause: unknown,
  ) {
    super('The create request is unresolved.');
  }
}

/** One logical create. It lives only as long as the open dialog. */
export interface CreateAttempt<Body> {
  readonly key: string;
  body?: Body;
  /** An earlier send had no answer, so Runtime may already hold the record. */
  unknown?: boolean;
}

export const newCreateAttempt = <Body>(): CreateAttempt<Body> => ({ key: crypto.randomUUID() });

/**
 * Sends the create under its key. While the result is unknown the same body is sent again;
 * after a confirmed rejection the body is built again from the corrected form.
 */
export async function sendCreate<Body, Created>(
  attempt: CreateAttempt<Body>,
  build: () => Body,
  send: (body: Body, key: string) => Promise<Created>,
): Promise<Created> {
  attempt.body ??= build();
  try {
    return await send(attempt.body, attempt.key);
  } catch (error) {
    const { status, code } = normalizeBackofficeApiError(error, '');
    if (code === 'IDEMPOTENCY_CONFLICT') throw new UnresolvedCreate('conflict', error);
    if (status === null || status === 408 || status === 429 || status >= 500) {
      attempt.unknown = true;
      throw new UnresolvedCreate('unknown', error);
    }
    // A later refusal says nothing about the send that had no answer.
    if (attempt.unknown && status === 403) throw new UnresolvedCreate('denied', error);
    if (attempt.unknown && status === 401) throw new UnresolvedCreate('unknown', error);
    delete attempt.body;
    throw error;
  }
}
