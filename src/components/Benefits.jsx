import React from 'react';
import { BENEFITS } from '../data/content.js';
import styles from '../styles/Benefits.module.css';

export default function Benefits() {
  return (
    <section id="benefits" className={styles.section} aria-labelledby="benefits-title">
      <div className={styles.inner}>
        <div className={styles.headerBlock}>
          <h2 id="benefits-title" className={styles.heading}>
            Learn with a clear purpose
          </h2>
        </div>

        <div className={styles.grid}>
          {BENEFITS.map((benefit) => (
            <article key={benefit.title} className={styles.card}>
              <span className={styles.mark} aria-hidden="true">
                {benefit.mark}
              </span>
              <h3 className={styles.cardTitle}>{benefit.title}</h3>
              <p className={styles.cardText}>{benefit.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
