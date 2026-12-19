// Shared wire types.

export type ErrorCode =
  | 'NotImplemented'
  | 'InvalidParams'
  | 'NotFound'
  | 'Unsupported'
  | 'PermissionDenied'
  | 'Cancelled'
  | 'Io'
  | 'Internal';

export type ClientErrorCode = 'Unreachable';

export interface ApiErrorBody {
  code: ErrorCode;
  message: string;
}

export interface ProgressEvent {
  stage: string;
  fraction?: number;
  message?: string;
  current?: number;
  total?: number;
}

export type WireMessage =
  | ({ type: 'progress' } & ProgressEvent)
  | { type: 'result'; value: unknown }
  | { type: 'error'; error: ApiErrorBody };
