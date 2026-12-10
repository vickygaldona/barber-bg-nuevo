/**
 * Datos reales de BG Barbería (fuente: Brief_BG_Barberia_para_Claude.docx).
 * No modificar precios, dirección, teléfono ni horarios sin autorización del negocio.
 */

export const BUSINESS = {
  name: "BG Barbería",
  tagline: "Tu estilo, nuestra precisión",
  address: "Paraguay 97, San Rafael, Mendoza, Argentina",
  addressShort: "Paraguay 97, San Rafael, Mendoza",
  whatsappDisplay: "+54 9 260 420-3037",
  whatsappNumber: "5492604203037",
  whatsappUrl: "https://wa.me/5492604203037",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=Paraguay+97%2C+San+Rafael%2C+Mendoza%2C+Argentina",
} as const;

/**
 * Planilla de turnos (Google Apps Script publicado como aplicación web, ver CONFIGURAR.md).
 * No es secreta: el navegador la usa para guardar reservas. Los datos de clientes los protege el PIN del panel.
 * La variable NEXT_PUBLIC_APPS_SCRIPT_URL, si está definida (aunque sea vacía), tiene prioridad sobre esta.
 */
export const APPS_SCRIPT_URL_DEFAULT =
  "https://script.google.com/macros/s/AKfycbxF-U_yz5TWBBw5j-v0M3W78XfnSGwPeIlYEWcMi2R5OJfmojzNZxMSed43ZtPrz0da/exec";

/** Zona horaria del negocio (Argentina no usa horario de verano). */
export const TIME_ZONE = "America/Argentina/Mendoza";

/** Duración de cada turno, en minutos. */
export const SLOT_MINUTES = 60;

/** Anticipación mínima para reservas del mismo día, en horas. */
export const MIN_NOTICE_HOURS = 2;

export type ModeId = "local" | "domicilio";

export const MODES: { id: ModeId; label: string; hint: string }[] = [
  { id: "local", label: "En el local", hint: "Venís a Paraguay 97" },
  { id: "domicilio", label: "A domicilio", hint: "Vamos a tu dirección" },
];

export type ServiceId = "corte" | "perfilado" | "corte-perfilado";

export interface Service {
  id: ServiceId;
  name: string;
  description: string;
  prices: Record<ModeId, number>;
}

export const SERVICES: Service[] = [
  {
    id: "corte",
    name: "Corte",
    description: "Corte de pelo.",
    prices: { local: 8000, domicilio: 10000 },
  },
  {
    id: "perfilado",
    name: "Perfilado de cejas",
    description: "Perfilado de cejas.",
    prices: { local: 1000, domicilio: 1000 },
  },
  {
    id: "corte-perfilado",
    name: "Corte + perfilado",
    description: "Corte de pelo y perfilado de cejas en el mismo turno.",
    prices: { local: 8500, domicilio: 10500 },
  },
];

/**
 * Horarios de atención por día de la semana (0 = domingo … 6 = sábado).
 * Cada rango es [hora de apertura, hora de cierre) en formato 24 h.
 * Los turnos son de 1 hora, así que el último comienza una hora antes del cierre.
 */
export const SCHEDULE: Record<number, [number, number][]> = {
  0: [],
  1: [[15, 21]],
  2: [[15, 21]],
  3: [[15, 21]],
  4: [[15, 21]],
  5: [[15, 21]],
  6: [
    [10, 13],
    [15, 21],
  ],
};

/** Texto de horarios para mostrar en la web. */
export const SCHEDULE_LABELS: { days: string; hours: string }[] = [
  { days: "Lunes a viernes", hours: "15:00 a 21:00" },
  { days: "Sábados", hours: "10:00 a 13:00 y 15:00 a 21:00" },
  { days: "Domingos", hours: "Cerrado" },
];

/** Imagen opcional del hero. Si el archivo existe en /public se usa; si no, se muestra un fondo sin foto. */
export const HERO_IMAGE_PATH = "/images/hero.jpg";