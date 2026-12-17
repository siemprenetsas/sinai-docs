export type UpcomingWebinar = {
  /** Fecha en Colombia, formato AAAA-MM-DD. Identifica la sesión: no repetir. */
  isoDate: string;
  time: string;
  title: string;
  /** Qué se lleva el asistente. */
  takeaway: string;
  audience: string;
  series: 'Ruta SINAI' | 'Aula Abierta SINAI';
  calendar: 'Calendario A' | 'Calendario B' | 'Calendarios A y B';
};

export const LIVE_PLATFORM = 'Twitch';
export const LIVE_CHANNEL_URL = 'https://www.twitch.tv/sinai_academico';

/**
 * Agenda pública de enero y febrero de 2027, ordenada por fecha.
 * Las sesiones pasadas se ocultan solas al día siguiente.
 */
export const upcomingWebinars: UpcomingWebinar[] = [
  {
    isoDate: '2027-01-13',
    time: '3:00 p. m.',
    title: 'Arranque de año en SINAI: checklist de configuración inicial y actualizaciones',
    takeaway: 'Deje su año lectivo configurado y llévese una lista de verificación para no olvidar nada.',
    audience: 'Secretaría académica, administrativos y coordinadores',
    series: 'Ruta SINAI',
    calendar: 'Calendario A',
  },
  {
    isoDate: '2027-01-14',
    time: '3:00 p. m.',
    title: 'Docentes en SINAI: planeación, calificaciones, asistencia y actualizaciones',
    takeaway: 'Quede listo para trabajar en la plataforma desde la primera semana de clases.',
    audience: 'Docentes nuevos y antiguos, y coordinadores',
    series: 'Ruta SINAI',
    calendar: 'Calendario A',
  },
  {
    isoDate: '2027-02-10',
    time: '3:00 p. m.',
    title: 'IA en el aula 101: usos responsables para docentes',
    takeaway: 'Conozca tres usos de la IA que ahorran tiempo sin comprometer la ética ni los datos.',
    audience: 'Docentes y coordinadores académicos',
    series: 'Aula Abierta SINAI',
    calendar: 'Calendarios A y B',
  },
  {
    isoDate: '2027-02-24',
    time: '3:00 p. m.',
    title: 'Ley 2626 de 2026 y educación digital: qué cambia para los colegios',
    takeaway: 'Entienda qué exige la ley de educación digital y cómo prepararse desde ya.',
    audience: 'Rectores, coordinadores académicos y docentes de tecnología',
    series: 'Aula Abierta SINAI',
    calendar: 'Calendarios A y B',
  },
];
