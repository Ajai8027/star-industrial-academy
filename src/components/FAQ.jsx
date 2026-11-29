import React from 'react';
import { FAQS } from '../data/content.js';
import styles from '../styles/FAQ.module.css';

export default function FAQ() {
  return (
    <section id="faq" className={styles.section} aria-labelledby="faq-title">
      <div className={styles.inner}>
        <h2 id="faq-title" className={styles.heading}>
          Frequently asked questions
        </h2>

        <div className={styles.list}>
          {FAQS.map((item) => (
            <details key={item.question} className={styles.item}>
              <summary className={styles.summary}>{item.question}</summary>
              <p className={styles.answer}>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
