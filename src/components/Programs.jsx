import React from 'react';
import { PROGRAMS } from '../data/content.js';
import styles from '../styles/Programs.module.css';

export default function Programs() {
  return (
    <section id="programs" className={styles.section} aria-labelledby="programs-title">
      <div className={styles.inner}>
        <h2 id="programs-title" className={styles.heading}>
          Choose your next learning path
        </h2>

        <div className={styles.grid}>
          {PROGRAMS.map((program) => (
            <article key={program.title} className={styles.card}>
              <span className={styles.duration}>{program.duration}</span>
              <h3 className={styles.cardTitle}>{program.title}</h3>
              <p className={styles.cardText}>{program.description}</p>
              <a className={styles.link} href="#register">
                Register interest <span aria-hidden="true">→</span>
              </a>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
