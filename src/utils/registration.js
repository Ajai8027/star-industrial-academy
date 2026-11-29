import { PROGRAM_OPTIONS } from '../data/content.js';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const REGISTRATION_ENDPOINT =
  import.meta.env.VITE_REGISTRATION_ENDPOINT || 'http://localhost:8765/api/register';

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
      mode: 'local-only',
      data: {
        status: 'local-confirmation',
        message: 'Thanks for your interest. Your request has been recorded.',
      },
    };
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 6000);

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
      const message =
        response.status === 422
          ? 'Please review your details and try again.'
          : 'The local registration receiver could not accept this request. Please try again.';
      return { ok: false, status: response.status, message };
    }

    return {
      ok: true,
      mode: 'local-api',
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
      message:
        'Could not reach the local registration receiver. Start it with python server.py and try again.',
    };
  } finally {
    window.clearTimeout(timeout);
  }
}
