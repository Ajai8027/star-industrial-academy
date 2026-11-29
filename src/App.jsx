import React from 'react';
import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import Benefits from './components/Benefits.jsx';
import Programs from './components/Programs.jsx';
import HowItWorks from './components/HowItWorks.jsx';
import RegistrationForm from './components/RegistrationForm.jsx';
import FAQ from './components/FAQ.jsx';
import Footer from './components/Footer.jsx';
import styles from './styles/App.module.css';

export default function App() {
  return (
    <>
      <a className={styles.skipLink} href="#main-content">
        Skip to main content
      </a>
      <Header />
      <main id="main-content" className={styles.main}>
        <Hero />
        <Benefits />
        <Programs />
        <HowItWorks />
        <RegistrationForm />
        <FAQ />
      </main>
      <Footer />
    </>
  );
}
