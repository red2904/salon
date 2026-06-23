import { useQuery } from "@tanstack/react-query";
import { CardSkeleton, ChartSkeleton, ListSkeleton } from "@/components/Skeletons";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { TrendingUp, Users, CalendarDays, UserPlus, Banknote, Receipt } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { format, startOfDay, endOfDay, subDays, startOfWeek, endOfWeek } from "date-fns";
import { ru } from "date-fns/locale";
import { useIsMobile } from "@/hooks/use-mobile";

const Dashboard = () => {
  const today = new Date();
  const todayStr = format(today, "yyyy-MM-dd");
  const isMobile = useIsMobile();

  const { data: todayAppointments = [], isLoading: loadingToday } = useQuery({
    queryKey: ["dashboard-today", todayStr],
    queryFn: async () => {
      const { data } = await supabase
        .from("appointments")
        .select("*, services(name, price, duration_minutes, category), masters(name)")
        .eq("appointment_date", todayStr)
        .order("start_time", { ascending: true });
      return data || [];
    },
  });

  const { data: weekAppointments = [] } = useQuery({
    queryKey: ["dashboard-week"],
    queryFn: async () => {
      const ws = format(startOfWeek(today, { weekStartsOn: 1 }), "yyyy-MM-dd");
      const we = format(endOfWeek(today, { weekStartsOn: 1 }), "yyyy-MM-dd");
      const { data } = await supabase
        .from("appointments")
        .select("appointment_date, services(price)")
        .gte("appointment_date", ws)
        .lte("appointment_date", we)
        .in("status", ["upcoming", "completed"]);
      return data || [];
    },
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["dashboard-profiles"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, created_at");
      return data || [];
    },
  });

  const { data: topServices = [] } = useQuery({
    queryKey: ["dashboard-top-services"],
    queryFn: async () => {
      const { data } = await supabase
        .from("appointments")
        .select("service_id, services(name, price)")
        .in("status", ["upcoming", "completed"]);
      const counts: Record<string, { name: string; count: number; revenue: number }> = {};
      (data || []).forEach((a: any) => {
        const sid = a.service_id;
        if (!counts[sid]) counts[sid] = { name: a.services?.name || "—", count: 0, revenue: 0 };
        counts[sid].count++;
        counts[sid].revenue += a.services?.price || 0;
      });
      return Object.values(counts).sort((a, b) => b.count - a.count).slice(0, 4);
    },
  });

  const activeToday = todayAppointments.filter((a: any) => a.status !== "cancelled");
  const revenueToday = activeToday.reduce((s: number, a: any) => s + (a.services?.price || 0), 0);
  const newClientsToday = profiles.filter((p: any) => format(new Date(p.created_at), "yyyy-MM-dd") === todayStr).length;
  const avgCheck = activeToday.length > 0 ? Math.round(revenueToday / activeToday.length) : 0;

  const weekDays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  const ws = startOfWeek(today, { weekStartsOn: 1 });
  const revenueData = weekDays.map((name, i) => {
    const d = new Date(ws);
    d.setDate(d.getDate() + i);
    const ds = format(d, "yyyy-MM-dd");
    const dayTotal = weekAppointments
      .filter((a: any) => a.appointment_date === ds)
      .reduce((s: number, a: any) => s + (a.services?.price || 0), 0);
    return { name, value: dayTotal };
  });
  const weekTotal = revenueData.reduce((s, d) => s + d.value, 0);

  const statusLabels: Record<string, { label: string; className: string }> = {
    upcoming: { label: "Предстоит", className: "bg-primary/10 text-primary" },
    confirmed: { label: "Подтверждено", className: "bg-primary/10 text-primary" },
    completed: { label: "Завершено", className: "bg-success/10 text-success" },
    cancelled: { label: "Отменено", className: "bg-destructive/10 text-destructive" },
  };

  const stats = [
    { label: "Выручка сегодня", value: `${revenueToday.toLocaleString()} ₽`, icon: Banknote },
    { label: "Записей сегодня", value: String(activeToday.length), icon: CalendarDays },
    { label: "Новые клиенты", value: String(newClientsToday), icon: UserPlus },
    { label: "Средний чек", value: `${avgCheck.toLocaleString()} ₽`, icon: Receipt },
  ];

  const { data: clientProfiles = [] } = useQuery({
    queryKey: ["dashboard-client-names", todayAppointments.map((a: any) => a.user_id)],
    queryFn: async () => {
      const userIds = [...new Set(todayAppointments.map((a: any) => a.user_id))];
      if (!userIds.length) return [];
      const { data } = await supabase.from("profiles").select("user_id, full_name").in("user_id", userIds);
      return data || [];
    },
    enabled: todayAppointments.length > 0,
  });

  const getClientName = (userId: string) => {
    const p = clientProfiles.find((pr: any) => pr.user_id === userId);
    return p?.full_name || "Клиент";
  };

  return (
    <AdminLayout>
      <div className="space-y-6 sm:space-y-8 animate-fade-in">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight">Главная</h1>
          <p className="font-body text-sm text-muted-foreground mt-1">Обзор состояния салона</p>
        </div>

        {loadingToday ? (
          <CardSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {stats.map((stat) => (
              <Card key={stat.label} className="p-3 sm:p-5 shadow-card">
                <div className="flex items-center justify-between mb-2 sm:mb-4">
                  <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl bg-secondary flex items-center justify-center">
                    <stat.icon className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                  </div>
                </div>
                <p className="font-heading text-lg sm:text-2xl font-bold tracking-tight">{stat.value}</p>
                <p className="font-ui text-[10px] sm:text-xs text-muted-foreground mt-1">{stat.label}</p>
              </Card>
            ))}
          </div>
        )}

        <Card className="p-4 sm:p-6 shadow-card">
          <div className="flex items-center justify-between mb-4 sm:mb-6">
            <div>
              <h2 className="font-heading text-sm sm:text-base font-semibold">Выручка за неделю</h2>
              <p className="font-ui text-xs text-muted-foreground mt-0.5">{weekTotal.toLocaleString()} ₽ итого</p>
            </div>
          </div>
          <div className="h-[180px] sm:h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueData}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(15, 55%, 60%)" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="hsl(15, 55%, 60%)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(240, 6%, 90%)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: isMobile ? 10 : 12 }} stroke="hsl(240, 5%, 46%)" axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10 }} stroke="hsl(240, 5%, 46%)" axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}к`} hide={isMobile} />
                <Tooltip formatter={(value: number) => [`${value.toLocaleString()} ₽`, "Выручка"]} />
                <Area type="monotone" dataKey="value" stroke="hsl(15, 55%, 60%)" fill="url(#colorRevenue)" strokeWidth={2.5} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div className="grid lg:grid-cols-5 gap-4 sm:gap-6">
          <Card className="lg:col-span-3 p-4 sm:p-6 shadow-card">
            <div className="flex items-center justify-between mb-4 sm:mb-5">
              <h2 className="font-heading text-sm sm:text-base font-semibold">Ближайшие записи</h2>
              <span className="font-ui text-xs text-muted-foreground">Сегодня</span>
            </div>
            {todayAppointments.length > 0 ? (
              <div className="space-y-0">
                {todayAppointments.map((apt: any) => {
                  const status = statusLabels[apt.status] || statusLabels.upcoming;
                  return (
                    <div key={apt.id} className="flex items-center py-2.5 sm:py-3 border-b border-border/50 last:border-0 gap-3 sm:gap-4">
                      <span className="font-ui text-xs sm:text-sm font-semibold text-foreground w-10 sm:w-12 shrink-0">{apt.start_time?.slice(0, 5)}</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-body text-xs sm:text-sm font-medium truncate">{getClientName(apt.user_id)}</p>
                        <p className="font-ui text-[10px] sm:text-xs text-muted-foreground truncate">{apt.services?.name} · {apt.masters?.name}</p>
                      </div>
                      <span className={`font-ui text-[10px] px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full font-medium whitespace-nowrap ${status.className}`}>
                        {status.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="font-body text-sm text-muted-foreground text-center py-8">Нет записей на сегодня</p>
            )}
          </Card>

          <Card className="lg:col-span-2 p-4 sm:p-6 shadow-card">
            <h2 className="font-heading text-sm sm:text-base font-semibold mb-4 sm:mb-5">Топ услуги</h2>
            {topServices.length > 0 ? (
              <div className="space-y-3 sm:space-y-4">
                {topServices.map((s: any, i: number) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-secondary flex items-center justify-center font-ui text-xs font-bold text-primary shrink-0">
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-body text-xs sm:text-sm font-medium truncate">{s.name}</p>
                      <p className="font-ui text-[10px] sm:text-xs text-muted-foreground">{s.count} записей</p>
                    </div>
                    <p className="font-heading text-xs sm:text-sm font-semibold whitespace-nowrap">{s.revenue.toLocaleString()} ₽</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-body text-sm text-muted-foreground text-center py-8">Нет данных</p>
            )}
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
};

export default Dashboard;
