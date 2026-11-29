import React from 'react';
import { HERO } from '../data/content.js';
import styles from '../styles/Hero.module.css';

export default function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.inner}>
        <div className={styles.content}>
          <p className={styles.eyebrow}>{HERO.eyebrow}</p>
          <h1 id="hero-title" className={styles.title}>
            {HERO.headline}
          </h1>
          <p className={styles.copy}>{HERO.paragraph}</p>

          <div className={styles.actions}>
            <a className={styles.primary} href="#programs">
              Explore Programs
            </a>
            <a className={styles.secondary} href="#register">
              Register Interest
            </a>
          </div>

          <p className={styles.ribbon}>{HERO.ribbon.join(' • ')}</p>
        </div>

        <div className={styles.figure}>
          <picture>
            <source srcSet="/assets/industrial_hero.webp" type="image/webp" />
            <img
              className={styles.image}
              src="/assets/industrial_hero.svg"
              alt="Illustration of an industrial production dashboard with three inspection stations, workflow controls and progress markers"
              width="900"
              height="680"
              loading="eager"
              decoding="async"
            />
          </picture>
        </div>
      </div>
    </section>
  );
}
