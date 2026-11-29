import { PROGRAM_OPTIONS, REGISTRATION } from '../data/content.js';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REQUEST_TIMEOUT_MS = 6000;
const LOCAL_API_START_COMMAND = 'python tools/local-registration-api/server.py';

export const REGISTRATION_ENDPOINT =
  import.meta.env.VITE_REGISTRATION_ENDPOINT || 'http://localhost:8765/api/register';

export const REGISTRATION_MODES = {
  LOCAL_API: 'local-api',
  OFFLINE_FILE: 'offline-file',
  HOSTED: 'hosted',
};

function isLocalUrl(value) {
  try {
    const url = new URL(value, window.location.href);
    return LOCAL_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

export function shouldSubmitToLocalApi() {
  if (typeof window === 'undefined') return false;

  const browserIsLocal = LOCAL_HOSTS.has(window.location.hostname);
  const localModeRequested = import.meta.env.VITE_REGISTRATION_MODE === 'local';
  const appIsInDevelopment = import.meta.env.DEV;

  return (
    browserIsLocal &&
    (appIsInDevelopment || localModeRequested) &&
    isLocalUrl(REGISTRATION_ENDPOINT)
  );
}

export function getRegistrationMode() {
  if (shouldSubmitToLocalApi()) return REGISTRATION_MODES.LOCAL_API;
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return REGISTRATION_MODES.OFFLINE_FILE;
  }
  return REGISTRATION_MODES.HOSTED;
}

export function getRegistrationModeNote(mode) {
  switch (mode) {
    case REGISTRATION_MODES.LOCAL_API:
      return 'Local API mode: details are sent only to the local receiver at http://localhost:8765.';
    case REGISTRATION_MODES.OFFLINE_FILE:
      return 'Offline file mode: no request is sent. Details stay in this browser and are not transmitted.';
    default:
      return 'Hosted preview mode: no request is sent. Details stay in this browser and are not transmitted.';
  }
}

export function validateRegistration(values) {
  const errors = {};
  const name = (values.fullName || '').trim();
  const email = (values.email || '').trim();

  if (!name) {
    errors.fullName = 'Full name is required.';
  } else if (name.length < 2 || name.length > 100) {
    errors.fullName = 'Enter a name between 2 and 100 characters.';
  }

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!values.program) {
    errors.program = 'Select a program interest.';
  } else if (!PROGRAM_OPTIONS.includes(values.program)) {
    errors.program = 'Select one of the listed programs.';
  }

  if (!values.consent) {
    errors.consent = 'Please provide your consent before submitting.';
  }

  return errors;
}

export async function submitRegistration(values) {
  const errors = validateRegistration(values);

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, message: 'Please review the highlighted fields.' };
  }

  if (!shouldSubmitToLocalApi()) {
    return {
      ok: true,
      mode: REGISTRATION_MODES.HOSTED,
      data: {
        status: 'local-confirmation',
        message: REGISTRATION.success,
      },
    };
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(REGISTRATION_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        program: values.program,
        consent: values.consent === true,
      }),
      signal: controller.signal,
    });

    let payload = {};
    try {
      payload = await response.json();
    } catch {
      payload = {};
    }

    if (!response.ok || response.status !== 201) {
      return {
        ok: false,
        status: response.status,
        message:
          response.status === 422
            ? 'Please review your details and try again.'
            : 'The local registration receiver could not accept this request. Please try again.',
      };
    }

    return {
      ok: true,
      mode: REGISTRATION_MODES.LOCAL_API,
      status: response.status,
      data: payload,
    };
  } catch (error) {
    if (error?.name === 'AbortError') {
      return {
        ok: false,
        message: 'The local registration receiver did not respond in time. Please try again.',
      };
    }

    return {
      ok: false,
      message: `Could not reach the local registration receiver. Start it with ${LOCAL_API_START_COMMAND} and try again.`,
    };
  } finally {
    window.clearTimeout(timeout);
  }
}
