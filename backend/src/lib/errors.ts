export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly retryAfter?: number,
  ) {
    super(message);
    this.name = 'AppError';
  }

  toJSON() {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.retryAfter !== undefined && { retryAfter: this.retryAfter }),
      },
    };
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(401, 'unauthorized', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access denied') {
    super(403, 'forbidden', message);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(404, 'not_found', `${resource} not found`);
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(400, 'invalid_request', message);
  }
}

export class RateLimitError extends AppError {
  constructor(retryAfter: number) {
    super(429, 'rate_limited', `Rate limit exceeded. Try again in ${retryAfter} seconds.`, retryAfter);
  }
}

export class QuotaExceededError extends AppError {
  constructor(period: 'daily' | 'monthly') {
    super(429, 'quota_exceeded', `${period === 'daily' ? 'Daily' : 'Monthly'} translation limit reached. Upgrade your plan for more.`);
  }
}

export class GuestQuotaExceededError extends AppError {
  constructor() {
    super(429, 'guest_quota_exceeded', 'Daily free translation limit reached. Create an account for more translations!');
  }
}

export class PlanRequiredError extends AppError {
  constructor(feature: string) {
    super(402, 'plan_required', `${feature} requires a paid plan.`);
  }
}

export class ProviderError extends AppError {
  constructor(message = 'AI provider failed') {
    super(502, 'provider_error', message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, 'conflict', message);
  }
}

export class ConfigurationError extends AppError {
  constructor(message: string) {
    super(500, 'configuration_error', message);
  }
}
