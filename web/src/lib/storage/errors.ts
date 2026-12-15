import type { FormattedZodIssue } from "@/lib/schemas";

export class StorageReadOnlyError extends Error {
  readonly status = 503;
  readonly code = "READ_ONLY_FILESYSTEM";

  constructor(
    message = "O sistema de arquivos é somente leitura e a sincronização via GitHub (GITHUB_TOKEN + GITHUB_REPO) não está configurada. Configure GITHUB_TOKEN e GITHUB_REPO para persistência em ambiente serverless ou utilize um diretório gravável via CONTENT_DIR."
  ) {
    super(message);
    this.name = "StorageReadOnlyError";
  }
}

export class StorageValidationError extends Error {
  readonly status = 400;
  readonly code = "VALIDATION_ERROR";
  readonly issues: FormattedZodIssue[];

  constructor(message: string, issues: FormattedZodIssue[] = []) {
    super(message);
    this.name = "StorageValidationError";
    this.issues = issues;
  }
}

export class StorageConflictError extends Error {
  readonly status = 409;
  readonly code = "CONFLICT";

  constructor(message: string) {
    super(message);
    this.name = "StorageConflictError";
  }
}

export class StorageNotFoundError extends Error {
  readonly status = 404;
  readonly code = "NOT_FOUND";

  constructor(message: string) {
    super(message);
    this.name = "StorageNotFoundError";
  }
}

export class StorageSyncError extends Error {
  readonly status = 502;
  readonly code = "GITHUB_SYNC_ERROR";

  constructor(message: string) {
    super(message);
    this.name = "StorageSyncError";
  }
}
