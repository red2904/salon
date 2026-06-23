import { useState } from "react";
import { ListSkeleton } from "@/components/Skeletons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import { format, addDays, subDays } from "date-fns";
import { ru } from "date-fns/locale";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";

const statusLabels: Record<string, { label: string; className: string }> = {
  upcoming: { label: "Предстоит", className: "bg-primary/10 text-primary" },
  completed: { label: "Завершено", className: "bg-success/10 text-success" },
  cancelled: { label: "Отменено", className: "bg-destructive/10 text-destructive" },
};

const Booking = () => {
  const queryClient = useQueryClient();
  const [currentDate, setCurrentDate] = useState(new Date());
  const dateStr = format(currentDate, "yyyy-MM-dd");
  const isMobile = useIsMobile();

  const { data: masters = [] } = useQuery({
    queryKey: ["admin-masters-list"],
    queryFn: async () => {
      const { data, error } = await supabase.from("masters").select("*").eq("is_active", true).order("name");
      if (error) throw error;
      return data;
    },
  });

  const [selectedMasterId, setSelectedMasterId] = useState<string | null>(null);
  const activeMasterId = selectedMasterId || masters[0]?.id;

  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ["admin-booking", dateStr, activeMasterId],
    queryFn: async () => {
      if (!activeMasterId) return [];
      const { data, error } = await supabase
        .from("appointments")
        .select("*, services(name, price, duration_minutes), masters(name)")
        .eq("appointment_date", dateStr)
        .eq("master_id", activeMasterId)
        .order("start_time");
      if (error) throw error;
      const userIds = [...new Set(data.map((a: any) => a.user_id))];
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name, phone").in("user_id", userIds);
      const profileMap: Record<string, any> = {};
      profiles?.forEach((p: any) => { profileMap[p.user_id] = p; });
      return data.map((a: any) => ({ ...a, client_profile: profileMap[a.user_id] || null }));
    },
    enabled: !!activeMasterId,
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("appointments").update({ status: "cancelled" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Запись отменена");
      queryClient.invalidateQueries({ queryKey: ["admin-booking"] });
    },
  });

  const completeMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("appointments").update({ status: "completed" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Запись завершена");
      queryClient.invalidateQueries({ queryKey: ["admin-booking"] });
    },
  });

  const hours = Array.from({ length: 11 }, (_, i) => i + 9);
  const hourHeight = isMobile ? 60 : 72;

  return (
    <AdminLayout>
      <div className="space-y-4 sm:space-y-6 animate-fade-in">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight">Записи</h1>
          <p className="font-body text-sm text-muted-foreground mt-1">Управление расписанием</p>
        </div>

        {/* Date nav */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-9 sm:w-9" onClick={() => setCurrentDate(subDays(currentDate, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="font-heading text-sm sm:text-base font-semibold flex-1 sm:flex-none sm:min-w-[220px] text-center">
            {format(currentDate, isMobile ? "d MMM, EE" : "EEEE, d MMMM", { locale: ru })}
          </span>
          <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-9 sm:w-9" onClick={() => setCurrentDate(addDays(currentDate, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCurrentDate(new Date())} className="text-xs hidden sm:inline-flex">
            Сегодня
          </Button>
        </div>

        {/* Master selector */}
        <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
          {masters.map((m: any) => (
            <button
              key={m.id}
              onClick={() => setSelectedMasterId(m.id)}
              className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg font-ui text-xs sm:text-sm transition-all whitespace-nowrap shrink-0 ${
                activeMasterId === m.id
                  ? "gradient-primary text-primary-foreground font-semibold shadow-sm"
                  : "bg-card text-foreground hover:bg-muted shadow-card"
              }`}
            >
              <span className="block">{m.name}</span>
              {!isMobile && (
                <span className={`block text-xs mt-0.5 ${activeMasterId === m.id ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                  {m.specialty}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Mobile: list view / Desktop: timeline */}
        {isMobile ? (
          <div className="space-y-3">
            {isLoading ? (
              <ListSkeleton rows={4} />
            ) : appointments.length === 0 ? (
              <p className="font-body text-muted-foreground text-center py-12">Нет записей на этот день</p>
            ) : (
              appointments.map((apt: any) => {
                const status = statusLabels[apt.status] || statusLabels.upcoming;
                return (
                  <Card key={apt.id} className={`p-4 shadow-card ${apt.status === "cancelled" ? "opacity-50" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-ui text-sm font-bold">{apt.start_time?.slice(0, 5)}</span>
                          <span className="font-ui text-xs text-muted-foreground">– {apt.end_time?.slice(0, 5)}</span>
                          <span className={`font-ui text-[10px] px-2 py-0.5 rounded-full font-medium ${status.className}`}>
                            {status.label}
                          </span>
                        </div>
                        <p className="font-body text-sm font-medium truncate">{apt.client_profile?.full_name || "Клиент"}</p>
                        <p className="font-ui text-xs text-muted-foreground truncate">{apt.services?.name} · {apt.services?.price?.toLocaleString()} ₽</p>
                      </div>
                      {apt.status === "upcoming" && (
                        <div className="flex gap-1 shrink-0">
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => completeMutation.mutate(apt.id)}>✓</Button>
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-destructive" onClick={() => cancelMutation.mutate(apt.id)}>✕</Button>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        ) : (
          <Card className="p-6 shadow-card">
            {isLoading ? (
              <ListSkeleton rows={6} />
            ) : (
              <div className="relative" style={{ height: hours.length * hourHeight }}>
                {hours.map((hour, i) => (
                  <div key={hour} className="absolute left-0 right-0 border-t border-border/50 flex items-start" style={{ top: i * hourHeight, height: hourHeight }}>
                    <span className="font-ui text-xs text-muted-foreground w-14 -mt-2.5 select-none">{hour}:00</span>
                    <div className="flex-1 h-full" />
                  </div>
                ))}
                {appointments.map((apt: any) => {
                  const [h, m] = apt.start_time.split(":").map(Number);
                  const [eh, em] = apt.end_time.split(":").map(Number);
                  const topOffset = ((h - 9) * 60 + m) / 60 * hourHeight;
                  const durationMins = (eh * 60 + em) - (h * 60 + m);
                  const height = Math.max((durationMins / 60) * hourHeight, 40);
                  const status = statusLabels[apt.status] || statusLabels.upcoming;
                  return (
                    <div
                      key={apt.id}
                      className={`absolute left-14 right-0 rounded-lg border px-4 py-2 cursor-pointer hover:shadow-sm transition-shadow ${
                        apt.status === "cancelled" ? "bg-destructive/10 border-destructive/30 opacity-50" :
                        apt.status === "completed" ? "bg-success/10 border-success/30" :
                        "bg-primary/10 border-primary/30"
                      }`}
                      style={{ top: topOffset, height }}
                    >
                      <div className="flex items-start justify-between">
                        <div className="min-w-0">
                          <p className="font-ui text-xs font-semibold truncate">{apt.client_profile?.full_name || "Клиент"}</p>
                          <p className="font-body text-xs text-muted-foreground truncate mt-0.5">
                            {apt.services?.name} · {apt.start_time?.slice(0, 5)}–{apt.end_time?.slice(0, 5)}
                          </p>
                        </div>
                        {apt.status === "upcoming" && (
                          <div className="flex gap-1 shrink-0 ml-2">
                            <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px]" onClick={() => completeMutation.mutate(apt.id)}>✓</Button>
                            <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px] text-destructive" onClick={() => cancelMutation.mutate(apt.id)}>✕</Button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {appointments.length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <p className="font-body text-muted-foreground">Нет записей на этот день</p>
                  </div>
                )}
              </div>
            )}
          </Card>
        )}
      </div>
    </AdminLayout>
  );
};

export default Booking;
