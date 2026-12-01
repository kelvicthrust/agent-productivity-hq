export type WorkReviewWorkerErrorCode =
  | 'unavailable'
  | 'cancelled'
  | 'timeout'
  | 'invalid_input'
  | 'invalid_output'
  | 'sign_in_required'
  | 'model_unavailable'
  | 'not_eligible'
  | 'usage_limit'
  | 'unsupported';

type WorkReviewOutputIssue =
  | 'response_size'
  | 'response_json'
  | 'response_schema'
  | 'codex_events'
  | 'codex_protocol'
  | 'codex_encoding'
  | 'session_notes'
  | 'empty_summary'
  | 'headline'
  | 'bullets';

export class WorkReviewWorkerError extends Error {
  readonly code: WorkReviewWorkerErrorCode;
  readonly outputIssue: WorkReviewOutputIssue | undefined;

  constructor(code: WorkReviewWorkerErrorCode, outputIssue?: WorkReviewOutputIssue) {
    super(code);
    this.name = 'WorkReviewWorkerError';
    this.code = code;
    this.outputIssue = outputIssue;
  }
}
