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
 * Agenda pública de enero a junio de 2027, ordenada por fecha.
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
  {
    isoDate: '2027-04-07',
    time: '3:00 p. m.',
    title: 'Cierre del primer periodo: notas, alertas académicas y boletines digitales',
    takeaway: 'Cierre el periodo a tiempo y publique los boletines sin errores.',
    audience: 'Secretaría académica, coordinadores y docentes',
    series: 'Ruta SINAI',
    calendar: 'Calendario A',
  },
  {
    isoDate: '2027-04-21',
    time: '3:00 p. m.',
    title: 'Protección de datos de estudiantes (Ley 1581 de 2012): obligaciones del colegio',
    takeaway: 'Sepa qué datos puede tratar, cómo pedir autorización y qué hacer ante un incidente.',
    audience: 'Rectores, secretaría, administrativos y docentes',
    series: 'Aula Abierta SINAI',
    calendar: 'Calendarios A y B',
  },
  {
    isoDate: '2027-05-12',
    time: '3:00 p. m.',
    title: 'Seguimiento académico y alertas tempranas: detectar estudiantes en riesgo',
    takeaway: 'Identifique a tiempo a los estudiantes en riesgo de perder el año.',
    audience: 'Coordinadores, directores de grupo y orientadores',
    series: 'Ruta SINAI',
    calendar: 'Calendarios A y B',
  },
  {
    isoDate: '2027-06-16',
    time: '3:00 p. m.',
    title: 'El SIEE (Decreto 1290) y la evaluación por competencias',
    takeaway: 'Alinee el SIEE con la plataforma y diseñe rúbricas coherentes con él.',
    audience: 'Rectores, coordinadores académicos y consejo académico',
    series: 'Aula Abierta SINAI',
    calendar: 'Calendarios A y B',
  },
];
