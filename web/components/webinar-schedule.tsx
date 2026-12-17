'use client';

import { CalendarClock, CalendarDays, Check, Clock3, ExternalLink, Info, Link2, Radio, Users } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { LIVE_CHANNEL_URL, LIVE_PLATFORM, upcomingWebinars, type UpcomingWebinar } from '@/lib/webinar-agenda';

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

const bogotaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function subscribeToDay(onChange: () => void) {
  const timer = window.setInterval(onChange, 60_000);
  document.addEventListener('visibilitychange', onChange);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}

/** Fecha de hoy en Colombia. En el HTML estático aún no se conoce y queda vacía. */
function useToday() {
  return useSyncExternalStore(subscribeToDay, () => bogotaDate.format(new Date()), () => '');
}

function usePendingWebinars() {
  const today = useToday();
  return { today, pending: upcomingWebinars.filter((webinar) => webinar.isoDate >= today) };
}

function dateParts(isoDate: string) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return {
    day: String(date.getUTCDate()),
    month: MONTHS[date.getUTCMonth()],
    weekday: WEEKDAYS[date.getUTCDay()],
  };
}

function countdownLabel(isoDate: string, today: string) {
  const days = Math.round((Date.parse(isoDate) - Date.parse(today)) / DAY_MS);
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Mañana';
  return `Faltan ${days} días`;
}

function WebinarDate({ isoDate }: { isoDate: string }) {
  const { day, month, weekday } = dateParts(isoDate);
  return (
    <time dateTime={isoDate} className="sinai-live-date">
      <span>{month.slice(0, 3).toUpperCase()}</span>
      <strong>{day}</strong>
      <small>{weekday}</small>
    </time>
  );
}

/** Panel de la portada: solo la próxima transmisión. */
export function NextWebinar() {
  const { today, pending } = usePendingWebinars();
  const [copied, setCopied] = useState(false);
  const webinar = pending[0];

  const copyAccessLink = async () => {
    try {
      await navigator.clipboard.writeText(LIVE_CHANNEL_URL);
    } catch {
      const field = document.createElement('textarea');
      field.value = LIVE_CHANNEL_URL;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.left = '-9999px';
      document.body.append(field);
      field.select();
      document.execCommand('copy');
      field.remove();
    }

    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  if (!webinar) {
    return (
      <p className="sinai-live-empty">
        Pronto anunciaremos la próxima transmisión. Siga este espacio para conocer las nuevas fechas.
      </p>
    );
  }

  return (
    <div className="sinai-live-event">
      <div className="sinai-live-event-top">
        <WebinarDate isoDate={webinar.isoDate} />

        <div className="sinai-live-event-copy">
          <span className="sinai-live-event-platform">
            <Radio aria-hidden="true" /> En vivo por {LIVE_PLATFORM} · {webinar.time}
          </span>
          <h3>{webinar.title}</h3>
          {today ? (
            <span className="sinai-live-countdown">
              <CalendarClock aria-hidden="true" /> {countdownLabel(webinar.isoDate, today)}
            </span>
          ) : null}
        </div>
      </div>

      <p className="sinai-live-objective">
        <strong>Qué se lleva</strong>
        {webinar.takeaway}
      </p>
      <p className="sinai-live-objective">
        <strong>Dirigido a</strong>
        {webinar.audience}
      </p>

      <div className="sinai-live-event-actions">
        <a href={LIVE_CHANNEL_URL} target="_blank" rel="noopener noreferrer" className="sinai-live-join">
          Unirse en {LIVE_PLATFORM}
          <ExternalLink aria-hidden="true" />
        </a>
        <button type="button" className="sinai-live-copy" data-copied={copied || undefined} onClick={copyAccessLink}>
          {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
          <span aria-live="polite">{copied ? 'Enlace copiado' : 'Copiar enlace'}</span>
        </button>
      </div>
    </div>
  );
}

/** Agenda completa, agrupada por mes. Desaparece cuando ya no quedan sesiones. */
export function WebinarAgenda() {
  const { pending } = usePendingWebinars();
  if (pending.length === 0) return null;

  const months = new Map<string, UpcomingWebinar[]>();
  for (const webinar of pending) {
    const { month } = dateParts(webinar.isoDate);
    months.set(month, [...(months.get(month) ?? []), webinar]);
  }

  return (
    <section className="sinai-agenda" id="sinai-webinar-agenda" aria-labelledby="sinai-agenda-title">
      <div className="sinai-webinar-library-heading">
        <div>
          <p>Enero y febrero de 2027</p>
          <h2 id="sinai-agenda-title">Agenda de webinars</h2>
        </div>
        <span>
          <CalendarDays aria-hidden="true" /> {pending.length} {pending.length === 1 ? 'sesión' : 'sesiones'}
        </span>
      </div>

      <p className="sinai-agenda-note">
        <Info aria-hidden="true" /> Fechas sujetas a cambios. Hora de Colombia.
      </p>

      {[...months].map(([month, webinars]) => (
        <section key={month} className="sinai-agenda-month" aria-labelledby={`sinai-agenda-${month}`}>
          <h3 id={`sinai-agenda-${month}`}>{month}</h3>
          <ol>
            {webinars.map((webinar) => (
              <li key={webinar.isoDate} className="sinai-agenda-item">
                <WebinarDate isoDate={webinar.isoDate} />
                <div className="sinai-agenda-copy">
                  <p className="sinai-agenda-tags" data-series={webinar.series}>
                    <span>{webinar.series}</span>
                    <span>{webinar.calendar}</span>
                  </p>
                  <h4>{webinar.title}</h4>
                  <p>{webinar.takeaway}</p>
                  <p className="sinai-agenda-meta">
                    <span><Clock3 aria-hidden="true" /> {webinar.time}</span>
                    <span><Users aria-hidden="true" /> {webinar.audience}</span>
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </section>
  );
}
