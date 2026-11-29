import React from 'react';
import { STEPS } from '../data/content.js';
import styles from '../styles/HowItWorks.module.css';

export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className={styles.section}
      aria-labelledby="how-it-works-title"
    >
      <div className={styles.inner}>
        <h2 id="how-it-works-title" className={styles.heading}>
          A straightforward path to getting started
        </h2>

        <ol className={styles.grid}>
          {STEPS.map((step) => (
            <li key={step.number} className={styles.step}>
              <span className={styles.number} aria-hidden="true">
                {step.number}
              </span>
              <h3 className={styles.stepTitle}>
                <span className={styles.visuallyHidden}>Step {step.number}: </span>
                {step.title}
              </h3>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
