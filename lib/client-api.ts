export type ErrorMap = Record<string, string[]>;

export class ApiError extends Error {
  status: number;
  errors: ErrorMap;

  constructor(status: number, errors: ErrorMap) {
    super(Object.values(errors).flat().join('. ') || `Request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const response = await fetch(path, {
    ...init,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const errors =
      data && typeof data === 'object' && 'errors' in data
        ? ((data as { errors: ErrorMap }).errors ?? {})
        : {};
    throw new ApiError(response.status, errors);
  }
  return data as T;
}

const FRIENDLY: Record<string, string> = {
  "can't be blank": 'This field is required.',
  'is invalid': 'Please enter a valid value.',
  'has already been taken': 'This value is already in use.',
  invalid: 'Invalid email or password.',
  'is missing': 'Please sign in to continue.',
  forbidden: 'You do not have permission to do that.',
  'not found': 'We could not find what you were looking for.',
  'is too short (minimum is 8 characters)': 'Password must be at least 8 characters.',
};

export function errorMessages(error: unknown): string[] {
  if (error instanceof ApiError) {
    const messages = Object.entries(error.errors).flatMap(([field, values]) =>
      values.map((value) => {
        const friendly = FRIENDLY[value] ?? value;
        if (field === 'credentials') return friendly;
        const label = field.replace(/([A-Z])/g, ' $1');
        return field === 'body' || field === 'title' || field === 'description'
          ? `${label.charAt(0).toUpperCase()}${label.slice(1)}: ${friendly}`
          : friendly;
      }),
    );
    if (messages.length > 0) return messages;
    if (error.status === 401) return ['Please sign in to continue.'];
    return [error.message];
  }
  if (error instanceof Error) return [error.message];
  return ['Something went wrong. Please try again.'];
}

