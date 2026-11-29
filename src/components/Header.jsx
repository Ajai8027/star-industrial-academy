import React, { useEffect, useRef, useState } from 'react';
import { NAV_ITEMS } from '../data/content.js';
import styles from '../styles/Header.module.css';

const ITEMS = [...NAV_ITEMS, { label: 'Register', href: '#register' }];

export default function Header() {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };

    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const resetOnDesktop = (event) => {
      if (event.matches) setOpen(false);
    };

    if (desktop.addEventListener) {
      desktop.addEventListener('change', resetOnDesktop);
      return () => desktop.removeEventListener('change', resetOnDesktop);
    }

    desktop.addListener(resetOnDesktop);
    return () => desktop.removeListener(resetOnDesktop);
  }, []);

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <a
          className={styles.brand}
          href="#main-content"
          aria-label="Star Industrial Academy. Skip to main content."
        >
          <img
            className={styles.logo}
            src="/assets/star_logo.svg"
            alt="Star Industrial Academy"
            width="530"
            height="100"
          />
        </a>

        <nav className={styles.nav} aria-label="Primary navigation">
          {ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={item.href === '#register' ? styles.cta : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <button
          ref={toggleRef}
          className={styles.toggle}
          type="button"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setOpen((current) => !current)}
        >
          <span className={styles.toggleIcon} aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className={styles.toggleText}>Menu</span>
        </button>
      </div>

      <nav
        id="mobile-menu"
        className={styles.mobileNav}
        aria-label="Mobile navigation"
        hidden={!open}
      >
        {ITEMS.map((item) => (
          <a key={item.href} href={item.href} onClick={() => setOpen(false)}>
            {item.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
