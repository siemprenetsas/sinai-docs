import type { Metadata } from 'next';
import Link from '@/components/no-prefetch-link';
import { ArrowDown, ArrowLeft, CalendarDays } from 'lucide-react';
import { SinaiBrandLogo } from '@/components/sinai-brand-logo';
import { SinaiFontSizeSwitch } from '@/components/sinai-font-size-switch';
import { SinaiSiteFooter } from '@/components/sinai-site-footer';
import { SinaiThemeSwitch } from '@/components/sinai-theme-switch';
import { WebinarGallery } from '@/components/webinar-gallery';
import { NextWebinar, WebinarAgenda } from '@/components/webinar-schedule';
import './webinars.css';

export const metadata: Metadata = {
  title: 'Webinars SINAI',
  description: 'Transmisiones en vivo, programación y grabaciones de los webinars de SINAI.',
};

export default function WebinarsPage() {
  return (
    <>
      <main className="sinai-webinars-main">
        <div className="sinai-webinars-container">
          <header className="sinai-webinars-header">
            <Link href="/" className="sinai-welcome-brand" aria-label="Volver al inicio del centro de ayuda SINAI">
              <SinaiBrandLogo />
              <span>Webinars</span>
            </Link>

            <div className="sinai-webinars-header-actions">
              <Link href="/" className="sinai-webinars-back">
                <ArrowLeft aria-hidden="true" />
                Volver al inicio
              </Link>
              <SinaiFontSizeSwitch />
              <SinaiThemeSwitch />
            </div>
          </header>
        </div>

        <section className="sinai-live-hero sinai-standby-hero" aria-labelledby="sinai-live-hero-title">
          <div className="sinai-webinars-container sinai-live-hero-inner">
            <div className="sinai-live-hero-copy sinai-standby-copy">
              <span className="sinai-standby-badge">
                <span aria-hidden="true" />
                Agenda 2027
              </span>
              <h1 id="sinai-live-hero-title">Conozca los webinars de 2027.</h1>
              <p>
                Consulte las sesiones programadas para enero y febrero y prepare a su equipo. El día del webinar, podrá
                unirse a la transmisión desde esta página.
              </p>

              <div className="sinai-live-hero-actions">
                <a href="#sinai-webinar-agenda" className="sinai-live-primary">
                  <CalendarDays aria-hidden="true" />
                  Consultar agenda
                </a>
                <a href="#sinai-webinar-library-title" className="sinai-live-secondary">
                  Ver webinars realizados
                  <ArrowDown aria-hidden="true" />
                </a>
              </div>
            </div>

            <section className="sinai-standby-agenda" aria-labelledby="sinai-live-panel-title">
              <div className="sinai-live-panel-heading">
                <p>Próximamente</p>
                <h2 id="sinai-live-panel-title">Próximo webinar</h2>
              </div>
              <NextWebinar />
            </section>
          </div>
        </section>

        <div className="sinai-webinars-container sinai-webinars-content">
          <WebinarAgenda />
          <WebinarGallery />
        </div>
      </main>
      <SinaiSiteFooter />
    </>
  );
}
