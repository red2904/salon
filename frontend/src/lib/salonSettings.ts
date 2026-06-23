export type SalonSettings = {
  name: string;
  phone: string;
  address: string;
  email: string;
  workHours: string;
};

export const DEFAULT_SALON_SETTINGS: SalonSettings = {
  name: 'Порядок',
  phone: '+7 (495) 123-45-67',
  address: 'Москва, ул. Пример, 12',
  email: 'info@poryadok.ru',
  workHours: '09:00 – 21:00',
};
