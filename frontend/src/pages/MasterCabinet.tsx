import { useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Logo from "@/components/Logo";
import { useSalonSettings } from "@/hooks/useSalonSettings";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { translateError } from "@/lib/errorTranslation";
import { LogOut, Plus, Calendar, Briefcase, Clock, Trash2, User, Phone, FileText, Pencil } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const MasterCabinet = () => {
  const { profile, signOut, masterId } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const salon = useSalonSettings();
  const [activeTab, setActiveTab] = useState<"services" | "schedule" | "appointments">("services");
  const [selectedServiceToAdd, setSelectedServiceToAdd] = useState("");
  const [serviceDuration, setServiceDuration] = useState("60");
  const [slotDate, setSlotDate] = useState("");
  const [slotStart, setSlotStart] = useState("09:00");
  const [slotEnd, setSlotEnd] = useState("10:00");
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [editDuration, setEditDuration] = useState("60");
  const [editSlot, setEditSlot] = useState({ available_date: "", start_time: "", end_time: "" });

  const { data: allServices = [] } = useQuery({
    queryKey: ["all-services"],
    queryFn: async () => {
      const { data, error } = await supabase.from("services").select("*").eq("is_active", true);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: myServiceLinks = [] } = useQuery({
    queryKey: ["master-services", masterId],
    queryFn: async () => {
      const { data, error } = await supabase.from("master_services").select("*").eq("master_id", masterId!);
      if (error) throw error;
      return data || [];
    },
    enabled: !!masterId,
  });

  const { data: availability = [] } = useQuery({
    queryKey: ["master-availability", masterId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("master_availability")
        .select("*")
        .eq("master_id", masterId!)
        .order("available_date", { ascending: true })
        .order("start_time", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!masterId,
  });

  const { data: appointments = [] } = useQuery({
    queryKey: ["master-appointments", masterId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("appointments")
        .select("*")
        .eq("master_id", masterId!)
        .order("appointment_date", { ascending: true })
        .order("start_time", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!masterId,
  });

  const serviceMap = useMemo(() => Object.fromEntries(allServices.map((s: any) => [s.id, s])), [allServices]);
  const linkedServiceIds = myServiceLinks.map((l: any) => l.service_id);
  const availableToAdd = allServices.filter((s: any) => !linkedServiceIds.includes(s.id));

  const addServiceMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("master_services").insert({
        master_id: masterId!,
        service_id: selectedServiceToAdd,
        duration_minutes: Number(serviceDuration),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Услуга добавлена мастеру");
      setSelectedServiceToAdd("");
      setServiceDuration("60");
      queryClient.invalidateQueries({ queryKey: ["master-services"] });
    },
    onError: (err: any) => toast.error(translateError(err.message)),
  });

  const updateServiceMutation = useMutation({
    mutationFn: async () => {
      const value = Number(editDuration);

      if (!Number.isInteger(value) || value < 1) {
        throw new Error("Введите корректную длительность");
      }

      const { error } = await supabase
        .from("master_services")
        .update({ duration_minutes: value })
        .eq("id", editingServiceId!);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Длительность услуги обновлена");
      setEditingServiceId(null);
      queryClient.invalidateQueries({ queryKey: ["master-services"] });
    },
    onError: (err: any) => toast.error(translateError(err.message)),
  });

  const removeServiceMutation = useMutation({
    mutationFn: async (linkId: string) => {
      const { error } = await supabase.from("master_services").delete().eq("id", linkId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Услуга убрана");
      queryClient.invalidateQueries({ queryKey: ["master-services"] });
    },
  });

  const createSlotMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("master_availability").insert({
        master_id: masterId!,
        available_date: slotDate,
        start_time: slotStart,
        end_time: slotEnd,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Слот добавлен");
      setSlotDate("");
      setSlotStart("09:00");
      setSlotEnd("10:00");
      queryClient.invalidateQueries({ queryKey: ["master-availability"] });
    },
    onError: (err: any) => toast.error(translateError(err.message)),
  });

  const updateSlotMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("master_availability").update(editSlot).eq("id", editingSlotId!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Слот обновлён");
      setEditingSlotId(null);
      queryClient.invalidateQueries({ queryKey: ["master-availability"] });
    },
    onError: (err: any) => toast.error(translateError(err.message)),
  });

  const removeSlotMutation = useMutation({
    mutationFn: async (slotId: string) => {
      const { error } = await supabase.from("master_availability").delete().eq("id", slotId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Слот удалён");
      queryClient.invalidateQueries({ queryKey: ["master-availability"] });
    },
    onError: (err: any) => toast.error(translateError(err.message)),
  });

  const groupedAvailability = useMemo(() => {
    const groups: Record<string, any[]> = {};
    availability.forEach((slot: any) => {
      if (!groups[slot.available_date]) groups[slot.available_date] = [];
      groups[slot.available_date].push(slot);
    });
    return groups;
  }, [availability]);

  const tabs = [
    { key: "services" as const, label: "Мои услуги", icon: Briefcase },
    { key: "schedule" as const, label: "Расписание", icon: Clock },
    { key: "appointments" as const, label: "Записи клиентов", icon: Calendar },
  ];

  return (
    <div className="min-h-screen gradient-mesh">
      <header className="glass sticky top-0 z-50 border-b-0">
        <div className="max-w-5xl mx-auto px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size="lg" />
            <div className="flex items-baseline gap-2">
              <span className="font-heading text-base font-bold tracking-tight">{salon.name}</span>
              <span className="font-ui text-xs text-muted-foreground">· Кабинет мастера</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={async () => { await signOut(); navigate("/"); }}>
              <LogOut className="h-4 w-4 mr-2" />Выйти
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        <div>
          <h2 className="font-heading text-2xl font-bold tracking-tight">Здравствуйте, {profile?.full_name || "Мастер"}</h2>
          <p className="font-body text-muted-foreground mt-1">Услуги, расписание и записи клиентов в одном месте</p>
        </div>

        <div className="flex gap-1 bg-muted/50 rounded-xl p-1">
          {tabs.map((tab) => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)} className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg font-ui text-sm transition-all ${activeTab === tab.key ? "bg-card shadow-sm font-semibold" : "text-muted-foreground hover:text-foreground"}`}>
              <tab.icon className="h-4 w-4" />{tab.label}
            </button>
          ))}
        </div>

        {activeTab === "services" && (
          <div className="space-y-6">
            <Card className="p-5 shadow-card space-y-4">
              <h3 className="font-heading text-base font-semibold">Добавить услугу себе</h3>
              <div className="grid md:grid-cols-[1fr_180px_auto] gap-3">
                <Select value={selectedServiceToAdd} onValueChange={setSelectedServiceToAdd}>
                  <SelectTrigger><SelectValue placeholder="Выберите услугу" /></SelectTrigger>
                  <SelectContent>
                    {availableToAdd.map((s: any) => <SelectItem key={s.id} value={String(s.id)}>{s.name} — {s.price}₽</SelectItem>)}
                  </SelectContent>
                </Select>
                <Input type="number" min={1} value={serviceDuration} onChange={(e) => setServiceDuration(e.target.value)} placeholder="Минуты" />
                <Button variant="gradient" disabled={!selectedServiceToAdd || !serviceDuration} onClick={() => addServiceMutation.mutate()}>
                  <Plus className="h-4 w-4 mr-1" />Добавить
                </Button>
              </div>
              <p className="font-ui text-xs text-muted-foreground">Администратор создаёт только каталог услуг. Здесь вы задаёте собственную длительность выполнения.</p>
            </Card>

            <div className="space-y-3">
              {myServiceLinks.length === 0 && <p className="font-body text-muted-foreground text-center py-8">У вас пока нет привязанных услуг</p>}
              {myServiceLinks.map((link: any) => {
                const service = serviceMap[link.service_id] || link.services || {};
                const isEditing = editingServiceId === link.id;
                return (
                  <Card key={link.id} className="p-4 shadow-card flex items-center justify-between gap-4">
                    <div>
                      <p className="font-body text-sm font-medium">{service.name}</p>
                      <p className="font-ui text-xs text-muted-foreground">{service.category} · {link.duration_minutes} мин · {service.price}₽</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isEditing ? (
                        <>
                          <Input className="w-24" type="number" min={1} value={editDuration} onChange={(e) => setEditDuration(e.target.value)} />
                          <Button size="sm" onClick={() => updateServiceMutation.mutate()}>Сохранить</Button>
                        </>
                      ) : (
                        <Button variant="ghost" size="sm" onClick={() => { setEditingServiceId(link.id); setEditDuration(String(link.duration_minutes)); }}><Pencil className="h-4 w-4" /></Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => removeServiceMutation.mutate(link.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "schedule" && (
          <div className="space-y-6">
            <Card className="p-5 shadow-card space-y-4">
              <div>
                <h3 className="font-heading text-base font-semibold">Новый слот</h3>
                <p className="font-ui text-xs text-muted-foreground mt-1">Создайте отдельное окно доступности. Клиент увидит только свободные слоты, которые подходят по длительности услуги.</p>
              </div>
              <div className="grid md:grid-cols-3 gap-3">
                <div className="space-y-1.5"><Label className="font-ui text-xs">Дата</Label><Input type="date" min={format(new Date(), "yyyy-MM-dd")} value={slotDate} onChange={(e) => setSlotDate(e.target.value)} /></div>
                <div className="space-y-1.5"><Label className="font-ui text-xs">Начало</Label><Input type="time" value={slotStart} onChange={(e) => setSlotStart(e.target.value)} /></div>
                <div className="space-y-1.5"><Label className="font-ui text-xs">Конец</Label><Input type="time" value={slotEnd} onChange={(e) => setSlotEnd(e.target.value)} /></div>
              </div>
              <Button variant="gradient" size="sm" disabled={!slotDate || !slotStart || !slotEnd} onClick={() => createSlotMutation.mutate()}>
                <Plus className="h-4 w-4 mr-1" />Добавить слот
              </Button>
            </Card>

            <div className="space-y-4">
              {Object.keys(groupedAvailability).length === 0 && <p className="font-body text-muted-foreground text-center py-8">Слотов пока нет</p>}
              {Object.entries(groupedAvailability).map(([date, slots]) => (
                <div key={date}>
                  <h4 className="font-heading text-sm font-semibold mb-2">{format(new Date(date), "d MMMM yyyy, EEEE", { locale: ru })}</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {slots.map((slot: any) => {
                      const isEditing = editingSlotId === slot.id;
                      return (
                        <Card key={slot.id} className={`p-4 shadow-card space-y-3 ${slot.is_booked ? "opacity-70 bg-muted/30" : ""}`}>
                          {isEditing ? (
                            <div className="space-y-2">
                              <Input type="date" value={editSlot.available_date} onChange={(e) => setEditSlot({ ...editSlot, available_date: e.target.value })} />
                              <div className="grid grid-cols-2 gap-2">
                                <Input type="time" value={editSlot.start_time} onChange={(e) => setEditSlot({ ...editSlot, start_time: e.target.value })} />
                                <Input type="time" value={editSlot.end_time} onChange={(e) => setEditSlot({ ...editSlot, end_time: e.target.value })} />
                              </div>
                            </div>
                          ) : (
                            <div>
                              <p className="font-ui text-sm font-medium">{slot.start_time?.slice(0, 5)} — {slot.end_time?.slice(0, 5)}</p>
                              <p className={`font-ui text-[11px] mt-1 ${slot.is_booked ? "text-destructive" : "text-emerald-600"}`}>{slot.is_booked ? "Занято" : "Свободно"}</p>
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            {!slot.is_booked && (
                              isEditing ? (
                                <>
                                  <Button size="sm" onClick={() => updateSlotMutation.mutate()}>Сохранить</Button>
                                  <Button variant="ghost" size="sm" onClick={() => setEditingSlotId(null)}>Отмена</Button>
                                </>
                              ) : (
                                <Button variant="ghost" size="sm" onClick={() => { setEditingSlotId(slot.id); setEditSlot({ available_date: slot.available_date, start_time: slot.start_time, end_time: slot.end_time }); }}><Pencil className="h-4 w-4 mr-1" />Изменить</Button>
                              )
                            )}
                            {!slot.is_booked && <Button variant="ghost" size="sm" className="text-destructive" onClick={() => removeSlotMutation.mutate(slot.id)}><Trash2 className="h-4 w-4 mr-1" />Удалить</Button>}
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "appointments" && (
          <div className="space-y-3">
            {appointments.length === 0 && <p className="font-body text-muted-foreground text-center py-8">Пока нет записей клиентов</p>}
            {appointments.map((apt: any) => {
              const client = apt.client_profile || {};
              const service = serviceMap[apt.service_id] || apt.services || {};
              return (
                <Card key={apt.id} className="p-5 shadow-card space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <p className="font-heading text-sm font-semibold">{format(new Date(apt.appointment_date), "d MMMM yyyy, EEEE", { locale: ru })}</p>
                      <p className="font-ui text-xs text-muted-foreground">{apt.start_time?.slice(0, 5)} — {apt.end_time?.slice(0, 5)}</p>
                    </div>
                    <span className={`font-ui text-xs px-2.5 py-1 rounded-full ${apt.status === "upcoming" ? "bg-primary/10 text-primary" : apt.status === "completed" ? "bg-green-500/10 text-green-600" : "bg-muted text-muted-foreground"}`}>
                      {apt.status === "upcoming" ? "Предстоит" : apt.status === "completed" ? "Завершено" : apt.status === "cancelled" ? "Отменено" : apt.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="flex items-start gap-3 bg-muted/30 rounded-lg p-3">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0"><User className="h-4 w-4 text-primary" /></div>
                      <div className="min-w-0">
                        <p className="font-body text-sm font-medium truncate">{client?.full_name || apt.client_name || "Клиент"}</p>
                        {client?.phone ? <p className="font-ui text-xs text-muted-foreground flex items-center gap-1"><Phone className="h-3 w-3" />{client.phone}</p> : <p className="font-ui text-xs text-muted-foreground">Телефон не указан</p>}
                      </div>
                    </div>
                    <div className="flex items-start gap-3 bg-muted/30 rounded-lg p-3">
                      <div className="h-8 w-8 rounded-full bg-accent/50 flex items-center justify-center shrink-0"><Briefcase className="h-4 w-4 text-accent-foreground" /></div>
                      <div className="min-w-0">
                        <p className="font-body text-sm font-medium truncate">{service.name}</p>
                        <p className="font-ui text-xs text-muted-foreground">{service.category} · {service.price}₽</p>
                      </div>
                    </div>
                  </div>

                  {apt.notes && <div className="flex items-start gap-2 text-xs text-muted-foreground"><FileText className="h-3.5 w-3.5 mt-0.5 shrink-0" /><p className="font-body">{apt.notes}</p></div>}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MasterCabinet;
