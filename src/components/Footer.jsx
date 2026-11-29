import { FOOTER } from '../data/content.js';
import styles from '../styles/Footer.module.css';

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div>
          <p className={styles.brand}>{FOOTER.brand}</p>
          <p className={styles.tagline}>{FOOTER.tagline}</p>
        </div>

        <nav className={styles.nav} aria-label="Footer navigation">
          <a href="#programs">Programs</a>
          <a href="#register">Registration</a>
        </nav>

        <p className={styles.bottom}>{FOOTER.copyright}</p>
      </div>
    </footer>
  );
}
