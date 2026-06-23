import { useEffect, useMemo, useState } from "react";
import { addMinutes, format, parse } from "date-fns";
import { ru } from "date-fns/locale";
import { ArrowRight, Calendar, Gift, History, LogOut, Plus, User, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import BirthdayPrompt from "@/components/BirthdayPrompt";
import Logo from "@/components/Logo";
import { useSalonSettings } from "@/hooks/useSalonSettings";
import ThemeToggle from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { translateError } from "@/lib/errorTranslation";
import { toast } from "sonner";

const Cabinet = () => {
  const { user, isAdmin, isMaster, profile, signOut, refetchProfile, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const salon = useSalonSettings();
  const [activeTab, setActiveTab] = useState<"upcoming" | "history" | "promotions" | "profile">("upcoming");
  const [showBooking, setShowBooking] = useState(false);
  const [dismissedBirthday, setDismissedBirthday] = useState(false);

  const shouldRedirectToMaster = !loading && isMaster && !isAdmin;

  useEffect(() => {
    if (shouldRedirectToMaster) {
      navigate("/master", { replace: true });
    }
  }, [shouldRedirectToMaster, navigate]);

  const { data: appointments = [] } = useQuery({
    queryKey: ["my-appointments", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("appointments")
        .select("*, services(name, price, category), masters(name)")
        .eq("user_id", user!.id)
        .order("appointment_date", { ascending: true })
        .order("start_time", { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!user && !shouldRedirectToMaster,
  });

  const { data: services = [] } = useQuery({
    queryKey: ["services-with-masters"],
    queryFn: async () => {
      const { data: svc, error } = await supabase.from("services").select("*").eq("is_active", true);
      if (error) throw error;

      const { data: links, error: linksError } = await supabase.from("master_services").select("service_id");
      if (linksError) throw linksError;

      const serviceIdsWithMasters = new Set((links || []).map((l: any) => l.service_id));
      return (svc || []).map((s: any) => ({ ...s, hasMasters: serviceIdsWithMasters.has(s.id) }));
    },
    enabled: !shouldRedirectToMaster,
  });

  const { data: masters = [] } = useQuery({
    queryKey: ["masters"],
    queryFn: async () => {
      const { data, error } = await supabase.from("masters").select("*").eq("is_active", true);
      if (error) throw error;
      return data || [];
    },
    enabled: !shouldRedirectToMaster,
  });

  if (shouldRedirectToMaster) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="font-ui text-sm text-muted-foreground">Переходим в кабинет мастера...</p>
      </div>
    );
  }

  const upcoming = appointments.filter((a: any) => a.status === "upcoming");
  const past = appointments.filter((a: any) => a.status !== "upcoming");
  const showBirthdayPrompt = !dismissedBirthday && profile && !profile.birth_date;

  const tabs = [
    { key: "upcoming" as const, label: "Мои записи", icon: Calendar },
    { key: "history" as const, label: "История", icon: History },
    { key: "promotions" as const, label: "Акции", icon: Gift },
    { key: "profile" as const, label: "Профиль", icon: User },
  ];

  const handleSaveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    try {
      const { error } = await supabase.from("profiles").update({
        last_name: formData.get("last_name") as string,
        first_name: formData.get("first_name") as string,
        patronymic: formData.get("patronymic") as string,
        phone: formData.get("phone") as string,
        full_name: [formData.get("last_name"), formData.get("first_name"), formData.get("patronymic")].filter(Boolean).join(" "),
      }).eq("user_id", user!.id);
      if (error) throw error;
      toast.success("Профиль сохранён");
      await refetchProfile();
    } catch (err: any) {
      toast.error(translateError(err.message));
    }
  };

  return (
    <div className="min-h-screen gradient-mesh">
      <header className="glass sticky top-0 z-50 border-b-0">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            <Logo size="lg" />
            <div className="flex items-baseline gap-1 sm:gap-2">
              <span className="font-heading text-sm sm:text-base font-bold tracking-tight">{salon.name}</span>
              <span className="font-ui text-[10px] sm:text-xs text-muted-foreground hidden sm:inline">· Личный кабинет</span>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            {isAdmin && <Button variant="ghost" size="sm" onClick={() => navigate("/admin")} className="hidden sm:inline-flex">Панель управления</Button>}
            <Button variant="ghost" size="sm" onClick={async () => { await signOut(); navigate("/"); }}>
              <LogOut className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Выйти</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-8">
        {showBirthdayPrompt && <BirthdayPrompt onDismiss={() => setDismissedBirthday(true)} />}

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-tight">Здравствуйте, {profile?.first_name || profile?.full_name || "Гость"}</h2>
            <p className="font-body text-sm text-muted-foreground mt-1">{upcoming.length > 0 ? `У вас ${upcoming.length} предстоящих записей` : "У вас пока нет записей"}</p>
          </div>
          <Button variant="gradient" size="default" onClick={() => setShowBooking(true)} className="shrink-0"><Plus className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Записаться</span></Button>
        </div>

        {upcoming.length > 0 && (
          <Card className="p-4 sm:p-5 shadow-card bg-gradient-to-r from-primary/5 to-accent-pink/5 border-primary/20">
            <p className="font-ui text-xs text-primary font-medium mb-2">Ближайшая запись</p>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-body text-sm sm:text-base font-semibold truncate">{(upcoming[0] as any).services?.name}</p>
                <p className="font-ui text-xs sm:text-sm text-muted-foreground mt-0.5 truncate">{(upcoming[0] as any).appointment_date ? format(new Date((upcoming[0] as any).appointment_date), "d MMMM", { locale: ru }) : ""} в {(upcoming[0] as any).start_time?.slice(0, 5)} · {(upcoming[0] as any).masters?.name}</p>
              </div>
              <div className="font-heading text-base sm:text-lg font-bold shrink-0">{(upcoming[0] as any).services?.price?.toLocaleString()} ₽</div>
            </div>
          </Card>
        )}

        <div className="flex gap-1 bg-muted/50 rounded-xl p-1 overflow-x-auto">
          {tabs.map((tab) => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)} className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 rounded-lg font-ui text-xs sm:text-sm transition-all whitespace-nowrap min-w-0 ${activeTab === tab.key ? "bg-card shadow-sm font-semibold" : "text-muted-foreground hover:text-foreground"}`}>
              <tab.icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          ))}
        </div>

        {showBooking && (
          <BookingForm
            services={services}
            masters={masters}
            userId={user!.id}
            onClose={() => setShowBooking(false)}
            onSuccess={() => {
              setShowBooking(false);
              queryClient.invalidateQueries({ queryKey: ["my-appointments"] });
            }}
          />
        )}

        {activeTab === "upcoming" && <div className="space-y-3">{upcoming.length === 0 ? <p className="font-body text-muted-foreground text-center py-12">Нет предстоящих записей</p> : upcoming.map((apt: any) => <AppointmentCard key={apt.id} appointment={apt} canCancel />)}</div>}
        {activeTab === "history" && <div className="space-y-3">{past.length === 0 ? <p className="font-body text-muted-foreground text-center py-12">История пуста</p> : past.map((apt: any) => <AppointmentCard key={apt.id} appointment={apt} />)}</div>}

        {activeTab === "promotions" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { title: "Весенняя скидка 20%", desc: "На все уходовые процедуры до 31 марта", deadline: "31 мар 2026" },
              { title: "Приведи подругу", desc: "Скидка 15% вам и подруге на любую услугу", deadline: "Бессрочно" },
              { title: "День рождения", desc: "Скидка 25% в день рождения и 3 дня после", deadline: "Персональная" },
            ].map((promo, i) => (
              <Card key={i} className="p-4 sm:p-5 shadow-card hover:shadow-elevated transition-shadow">
                <h3 className="font-heading text-sm font-semibold">{promo.title}</h3>
                <p className="font-body text-sm text-muted-foreground mt-1">{promo.desc}</p>
                <p className="font-ui text-xs text-muted-foreground mt-2">До: {promo.deadline}</p>
                <Button variant="default" size="sm" className="mt-3 text-xs" onClick={() => setShowBooking(true)}>Записаться <ArrowRight className="h-3 w-3 ml-1" /></Button>
              </Card>
            ))}
          </div>
        )}

        {activeTab === "profile" && (
          <div className="max-w-md space-y-4">
            <Card className="p-4 sm:p-6 shadow-card">
              <h3 className="font-heading text-base font-semibold mb-6">Мои данные</h3>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="space-y-2"><Label className="font-ui text-sm">Фамилия</Label><Input name="last_name" defaultValue={profile?.last_name || ""} /></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2"><Label className="font-ui text-sm">Имя</Label><Input name="first_name" defaultValue={profile?.first_name || ""} /></div>
                  <div className="space-y-2"><Label className="font-ui text-sm">Отчество</Label><Input name="patronymic" defaultValue={profile?.patronymic || ""} /></div>
                </div>
                <div className="space-y-2"><Label className="font-ui text-sm">Email</Label><Input defaultValue={user?.email || ""} disabled /></div>
                <div className="space-y-2"><Label className="font-ui text-sm">Телефон</Label><Input name="phone" defaultValue={profile?.phone || ""} placeholder="+7 (___) ___-__-__" /></div>
                <div className="flex gap-2 pt-2"><Button type="submit" variant="gradient" size="sm">Сохранить</Button></div>
              </form>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

const BookingForm = ({ services, userId, onClose, onSuccess }: { services: any[]; masters: any[]; userId: string; onClose: () => void; onSuccess: () => void; }) => {
  const [step, setStep] = useState(1);
  const [serviceId, setServiceId] = useState("");
  const [masterId, setMasterId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [loading, setLoading] = useState(false);
  const selectedService = services.find((s: any) => s.id === serviceId);

  const { data: mastersForService = [] } = useQuery({
    queryKey: ["masters-for-service", serviceId],
    queryFn: async () => {
      const { data, error } = await supabase.from("master_services").select("master_id, duration_minutes, masters(id, name, specialty)").eq("service_id", serviceId);
      if (error) throw error;
      return (data || []).map((ms: any) => ({ ...(ms.masters || {}), duration_minutes: ms.duration_minutes })).filter((x: any) => x.id);
    },
    enabled: !!serviceId && step >= 2,
  });

  const selectedLink = mastersForService.find((m: any) => m.id === masterId);

  const { data: availableSlots = [] } = useQuery({
    queryKey: ["available-slots", masterId, serviceId, date],
    queryFn: async () => {
      const { data, error } = await supabase.from("master_availability").select("*").eq("master_id", masterId).eq("available_date", date).eq("is_booked", false).order("start_time", { ascending: true });
      if (error) throw error;
      const requiredMinutes = selectedLink?.duration_minutes || 0;
      return (data || []).filter((slot: any) => {
        const [sh, sm] = String(slot.start_time).split(":").map(Number);
        const [eh, em] = String(slot.end_time).split(":").map(Number);
        return (eh * 60 + em - (sh * 60 + sm)) >= requiredMinutes;
      });
    },
    enabled: !!masterId && !!serviceId && !!date && step >= 3,
  });

  const handleBook = async () => {
    if (!serviceId || !masterId || !date || !time) return;
    setLoading(true);
    try {
      const { error } = await supabase.from("appointments").insert({
        user_id: userId,
        service_id: serviceId,
        master_id: masterId,
        appointment_date: date,
        start_time: time,
        status: "upcoming",
      });
      if (error) throw error;
      toast.success("Вы записаны! Ждём вас.");
      onSuccess();
    } catch (err: any) {
      toast.error(translateError(err.message));
    } finally {
      setLoading(false);
    }
  };

  const steps = ["Услуга", "Мастер", "Дата и время", "Подтверждение"];

  return (
    <Card className="p-4 sm:p-6 shadow-elevated relative animate-fade-in">
      <button onClick={onClose} className="absolute top-3 right-3 sm:top-4 sm:right-4 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
      <div className="flex items-center gap-1 sm:gap-2 mb-5 sm:mb-6">{steps.map((s, i) => <div key={i} className="flex items-center gap-1 sm:gap-2"><div className={`h-6 w-6 sm:h-7 sm:w-7 rounded-full flex items-center justify-center font-ui text-[10px] sm:text-xs font-bold ${step > i + 1 ? "bg-success text-success-foreground" : step === i + 1 ? "gradient-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{i + 1}</div>{i < 3 && <div className={`w-4 sm:w-8 h-0.5 ${step > i + 1 ? "bg-success" : "bg-muted"}`} />}</div>)}</div>
      <h3 className="font-heading text-base sm:text-lg font-semibold mb-4">{steps[step - 1]}</h3>

      {step === 1 && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{services.map((s: any) => <button key={s.id} disabled={!s.hasMasters} onClick={() => { if (s.hasMasters) { setServiceId(s.id); setMasterId(""); setStep(2); } }} className={`p-4 rounded-xl border text-left transition-all ${!s.hasMasters ? "opacity-50 cursor-not-allowed border-border" : serviceId === s.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"}`}><p className="font-body text-sm font-medium">{s.name}</p><p className="font-ui text-xs text-muted-foreground mt-1">длительность задаёт мастер</p><div className="flex items-center justify-between mt-2"><p className="font-heading text-base font-bold">{s.price.toLocaleString()} ₽</p>{!s.hasMasters && <span className="font-ui text-[10px] text-destructive">Нет мастеров</span>}</div></button>)}</div>}

      {step === 2 && (
        <div className="space-y-3">
          {mastersForService.length === 0 ? <p className="font-body text-muted-foreground text-center py-8">Нет мастеров, предоставляющих эту услугу</p> : <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{mastersForService.map((m: any) => <button key={m.id} onClick={() => { setMasterId(m.id); setDate(""); setTime(""); setStep(3); }} className={`p-4 rounded-xl border text-left transition-all ${masterId === m.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"}`}><div className="h-10 w-10 rounded-full gradient-primary flex items-center justify-center mb-2"><span className="font-ui text-sm font-bold text-primary-foreground">{m.name?.charAt(0)}</span></div><p className="font-body text-sm font-medium">{m.name}</p><p className="font-ui text-xs text-muted-foreground">{m.specialty}</p><p className="font-ui text-xs text-muted-foreground mt-1">Длительность: {m.duration_minutes} мин</p></button>)}</div>}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="space-y-2"><Label className="font-ui text-sm">Дата</Label><Input type="date" value={date} onChange={(e) => { setDate(e.target.value); setTime(""); }} min={format(new Date(), "yyyy-MM-dd")} required /></div>
          {date && <div className="space-y-2"><Label className="font-ui text-sm">Свободные подходящие слоты</Label>{availableSlots.length === 0 ? <p className="font-body text-sm text-muted-foreground py-4">Нет свободных слотов на эту дату</p> : <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">{availableSlots.map((slot: any) => <button key={slot.id} onClick={() => setTime(slot.start_time?.slice(0, 5))} className={`py-2 rounded-lg font-ui text-sm transition-all ${time === slot.start_time?.slice(0, 5) ? "gradient-primary text-primary-foreground font-semibold" : "bg-muted hover:bg-muted/80"}`}>{slot.start_time?.slice(0, 5)}</button>)}</div>}</div>}
          <Button variant="gradient" className="w-full mt-4" disabled={!date || !time} onClick={() => setStep(4)}>Далее</Button>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4">
          <div className="bg-muted/50 rounded-xl p-4 space-y-2">
            <div className="flex justify-between font-ui text-sm"><span className="text-muted-foreground">Услуга</span><span className="font-medium">{selectedService?.name}</span></div>
            <div className="flex justify-between font-ui text-sm"><span className="text-muted-foreground">Мастер</span><span className="font-medium">{selectedLink?.name}</span></div>
            <div className="flex justify-between font-ui text-sm"><span className="text-muted-foreground">Дата</span><span className="font-medium">{date ? format(new Date(date), "d MMMM yyyy", { locale: ru }) : ""}</span></div>
            <div className="flex justify-between font-ui text-sm"><span className="text-muted-foreground">Время</span><span className="font-medium">{time}</span></div>
            <div className="flex justify-between font-ui text-sm"><span className="text-muted-foreground">Длительность</span><span className="font-medium">{selectedLink?.duration_minutes} мин</span></div>
            <div className="border-t border-border pt-2 flex justify-between font-heading text-base"><span>Итого</span><span className="font-bold">{selectedService?.price?.toLocaleString()} ₽</span></div>
          </div>
          <Button variant="gradient" className="w-full" onClick={handleBook} disabled={loading}>{loading ? "Записываем..." : "Подтвердить запись"}</Button>
        </div>
      )}

      {step > 1 && step < 4 && <Button variant="ghost" size="sm" className="mt-4" onClick={() => setStep(step - 1)}>Назад</Button>}
    </Card>
  );
};

const AppointmentCard = ({ appointment, canCancel }: { appointment: any; canCancel?: boolean }) => {
  const queryClient = useQueryClient();
  const cancelMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("appointments").update({ status: "cancelled" }).eq("id", appointment.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Запись отменена"); queryClient.invalidateQueries({ queryKey: ["my-appointments"] }); },
  });

  const statusLabel: Record<string, { label: string; className: string }> = {
    upcoming: { label: "Предстоит", className: "bg-primary/10 text-primary" },
    completed: { label: "Завершено", className: "bg-success/10 text-success" },
    cancelled: { label: "Отменено", className: "bg-destructive/10 text-destructive" },
  };

  const status = statusLabel[appointment.status] || statusLabel.upcoming;

  return (
    <Card className="p-3 sm:p-4 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><Calendar className="h-4 w-4 sm:h-5 sm:w-5 text-primary" /></div>
        <div className="min-w-0">
          <p className="font-body text-sm font-medium truncate">{appointment.services?.name}</p>
          <p className="font-ui text-xs text-muted-foreground truncate">{appointment.appointment_date ? format(new Date(appointment.appointment_date), "d MMMM", { locale: ru }) : ""} в {appointment.start_time?.slice(0, 5)} · {appointment.masters?.name}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3 ml-12 sm:ml-0">
        <span className={`font-ui text-xs px-2.5 py-1 rounded-full ${status.className}`}>{status.label}</span>
        {canCancel && appointment.status === "upcoming" && <Button variant="ghost" size="sm" className="text-xs text-destructive" onClick={() => cancelMutation.mutate()}>Отменить</Button>}
      </div>
    </Card>
  );
};

export default Cabinet;
