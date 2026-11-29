import React, { useRef, useState } from 'react';
import { PROGRAM_OPTIONS, REGISTRATION } from '../data/content.js';
import {
  shouldSubmitToLocalApi,
  submitRegistration,
  validateRegistration,
} from '../utils/registration.js';
import styles from '../styles/RegistrationForm.module.css';

const EMPTY_VALUES = {
  fullName: '',
  email: '',
  program: '',
  consent: false,
};

export default function RegistrationForm() {
  const [values, setValues] = useState(EMPTY_VALUES);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ type: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef(null);
  const localApiMode = shouldSubmitToLocalApi();

  const focusFirstInvalid = () => {
    window.requestAnimationFrame(() => {
      formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
    });
  };

  const updateField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validateRegistration(values);
    setErrors(nextErrors);
    setStatus({ type: '', message: '' });

    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalid();
      return;
    }

    setSubmitting(true);
    const result = await submitRegistration(values);
    setSubmitting(false);

    if (result.ok) {
      setStatus({
        type: 'success',
        message: result.data?.message || REGISTRATION.success,
      });
      setValues(EMPTY_VALUES);
      setErrors({});
      return;
    }

    if (result.errors) {
      setErrors(result.errors);
      focusFirstInvalid();
    }

    setStatus({
      type: 'error',
      message: result.message || 'The request could not be completed. Please try again.',
    });
  };

  const isOfflineFile = window.location.protocol === 'file:';

  const modeNote = localApiMode
    ? 'Local API mode: details are sent only to the local receiver at http://localhost:8765.'
    : isOfflineFile
      ? 'Offline file mode: no request is sent. Details stay in this browser and are not transmitted.'
      : 'Hosted preview mode: no request is sent. Details stay in this browser and are not transmitted.';

  return (
    <section id="register" className={styles.section} aria-labelledby="register-title">
      <div className={styles.inner}>
        <div className={styles.intro}>
          <h2 id="register-title" className={styles.heading}>
            {REGISTRATION.heading}
          </h2>
          <p className={styles.introText}>{REGISTRATION.paragraph}</p>
        </div>

        <div className={styles.card}>
          {status.message && (
            <p
              className={status.type === 'error' ? styles.errorStatus : styles.successStatus}
              role={status.type === 'error' ? 'alert' : 'status'}
            >
              {status.message}
            </p>
          )}

          <form ref={formRef} className={styles.form} onSubmit={handleSubmit} noValidate>
            <div className={styles.row}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="fullName">
                  Full name <span aria-hidden="true">*</span>
                </label>
                <input
                  id="fullName"
                  name="fullName"
                  className={styles.input}
                  type="text"
                  autoComplete="name"
                  required
                  value={values.fullName}
                  onChange={(event) => updateField('fullName', event.target.value)}
                  aria-invalid={Boolean(errors.fullName)}
                  aria-describedby={errors.fullName ? 'fullName-error' : undefined}
                />
                {errors.fullName && (
                  <p id="fullName-error" className={styles.error}>
                    {errors.fullName}
                  </p>
                )}
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="email">
                  Email address <span aria-hidden="true">*</span>
                </label>
                <input
                  id="email"
                  name="email"
                  className={styles.input}
                  type="email"
                  autoComplete="email"
                  required
                  value={values.email}
                  onChange={(event) => updateField('email', event.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'email-error' : undefined}
                />
                {errors.email && (
                  <p id="email-error" className={styles.error}>
                    {errors.email}
                  </p>
                )}
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="program">
                Program interest <span aria-hidden="true">*</span>
              </label>
              <select
                id="program"
                name="program"
                className={styles.select}
                required
                value={values.program}
                onChange={(event) => updateField('program', event.target.value)}
                aria-invalid={Boolean(errors.program)}
                aria-describedby={errors.program ? 'program-error' : undefined}
              >
                <option value="">Select a program</option>
                {PROGRAM_OPTIONS.map((program) => (
                  <option key={program} value={program}>
                    {program}
                  </option>
                ))}
              </select>
              {errors.program && (
                <p id="program-error" className={styles.error}>
                  {errors.program}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.consent} htmlFor="consent">
                <input
                  id="consent"
                  name="consent"
                  className={styles.checkbox}
                  type="checkbox"
                  required
                  checked={values.consent}
                  onChange={(event) => updateField('consent', event.target.checked)}
                  aria-invalid={Boolean(errors.consent)}
                  aria-describedby={errors.consent ? 'consent-error' : undefined}
                />
                <span>
                  {REGISTRATION.consentLabel} <span aria-hidden="true">*</span>
                </span>
              </label>
              {errors.consent && (
                <p id="consent-error" className={styles.error}>
                  {errors.consent}
                </p>
              )}
            </div>

            <button className={styles.submit} type="submit" disabled={submitting}>
              {submitting ? 'Submitting…' : REGISTRATION.button}
            </button>

            <p className={styles.modeNote}>{modeNote}</p>
          </form>
        </div>
      </div>
    </section>
  );
}
