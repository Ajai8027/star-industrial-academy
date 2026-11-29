import React from 'react';
import styles from '../styles/Footer.module.css';

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div>
          <p className={styles.brand}>STAR INDUSTRIAL ACADEMY</p>
          <p className={styles.tagline}>Skills for the next shift.</p>
        </div>

        <nav className={styles.nav} aria-label="Footer navigation">
          <a href="#programs">Programs</a>
          <a href="#register">Registration</a>
        </nav>

        <p className={styles.bottom}>© 2026 Star Industrial Academy</p>
      </div>
    </footer>
  );
}
