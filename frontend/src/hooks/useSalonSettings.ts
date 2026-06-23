import { useQuery } from "@tanstack/react-query";
import { backend } from "@/lib/api";

export type SalonSettings = {
  name: string;
  phone: string;
  address: string;
  email: string;
  workHours: string;
};

const DEFAULT_SETTINGS: SalonSettings = {
  name: "Порядок",
  phone: "+7 (495) 123-45-67",
  address: "Москва, ул. Пример, 12",
  email: "info@poryadok.ru",
  workHours: "09:00 – 21:00",
};

export function useSalonSettings() {
  const { data } = useQuery({
    queryKey: ["salon-settings"],
    queryFn: async () => {
      const settings = await backend.getSalonSettings();
      return {
        name: settings?.name || DEFAULT_SETTINGS.name,
        phone: settings?.phone || DEFAULT_SETTINGS.phone,
        address: settings?.address || DEFAULT_SETTINGS.address,
        email: settings?.email || DEFAULT_SETTINGS.email,
        workHours: settings?.workHours || settings?.work_hours || DEFAULT_SETTINGS.workHours,
      } satisfies SalonSettings;
    },
    staleTime: 60_000,
  });

  return data ?? DEFAULT_SETTINGS;
}
