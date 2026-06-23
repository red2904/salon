import { useQuery } from "@tanstack/react-query";
import { ChartSkeleton } from "@/components/Skeletons";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar } from "recharts";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { ru } from "date-fns/locale";
import { useIsMobile } from "@/hooks/use-mobile";

const COLORS = ["hsl(15, 55%, 60%)", "hsl(35, 65%, 65%)", "hsl(20, 40%, 45%)", "hsl(30, 50%, 70%)", "hsl(10, 45%, 55%)"];

const Analytics = () => {
  const isMobile = useIsMobile();

  const { data: revenueByMonth = [], isLoading: loadingRevenue } = useQuery({
    queryKey: ["analytics-revenue"],
    queryFn: async () => {
      const months = [];
      for (let i = 5; i >= 0; i--) {
        const d = subMonths(new Date(), i);
        const start = format(startOfMonth(d), "yyyy-MM-dd");
        const end = format(endOfMonth(d), "yyyy-MM-dd");
        const { data } = await supabase
          .from("appointments")
          .select("service_id, services(price)")
          .gte("appointment_date", start)
          .lte("appointment_date", end)
          .in("status", ["upcoming", "completed"]);
        const total = (data || []).reduce((sum: number, a: any) => sum + (a.services?.price || 0), 0);
        months.push({ name: format(d, "LLL", { locale: ru }), value: total });
      }
      return months;
    },
  });

  const { data: serviceDistribution = [] } = useQuery({
    queryKey: ["analytics-services"],
    queryFn: async () => {
      const { data } = await supabase
        .from("appointments")
        .select("service_id, services(category)")
        .in("status", ["upcoming", "completed"]);
      const counts: Record<string, number> = {};
      (data || []).forEach((a: any) => {
        const cat = a.services?.category || "Другое";
        counts[cat] = (counts[cat] || 0) + 1;
      });
      const total = Object.values(counts).reduce((s, v) => s + v, 0) || 1;
      return Object.entries(counts).map(([name, count], i) => ({
        name,
        value: Math.round((count / total) * 100),
        color: COLORS[i % COLORS.length],
      }));
    },
  });

  const { data: revenueByMaster = [] } = useQuery({
    queryKey: ["analytics-masters"],
    queryFn: async () => {
      const { data } = await supabase
        .from("appointments")
        .select("master_id, masters(name), services(price)")
        .in("status", ["upcoming", "completed"]);
      const totals: Record<string, { name: string; value: number }> = {};
      (data || []).forEach((a: any) => {
        const mid = a.master_id;
        if (!totals[mid]) totals[mid] = { name: a.masters?.name || "—", value: 0 };
        totals[mid].value += a.services?.price || 0;
      });
      return Object.values(totals).sort((a, b) => b.value - a.value).slice(0, 6);
    },
  });

  const { data: clientsData = [] } = useQuery({
    queryKey: ["analytics-clients"],
    queryFn: async () => {
      const { data: profiles } = await supabase.from("profiles").select("user_id, created_at");
      const { data: appointments } = await supabase
        .from("appointments")
        .select("user_id, appointment_date")
        .in("status", ["upcoming", "completed"]);
      const months = [];
      for (let i = 5; i >= 0; i--) {
        const d = subMonths(new Date(), i);
        const start = startOfMonth(d);
        const end = endOfMonth(d);
        const monthAppts = (appointments || []).filter(
          (a) => new Date(a.appointment_date) >= start && new Date(a.appointment_date) <= end
        );
        const uniqueUsers = [...new Set(monthAppts.map((a) => a.user_id))];
        const newCount = uniqueUsers.filter((uid) => {
          const p = (profiles || []).find((pr) => pr.user_id === uid);
          return p && new Date(p.created_at) >= start && new Date(p.created_at) <= end;
        }).length;
        months.push({
          name: format(d, "LLL", { locale: ru }),
          new: newCount,
          returning: uniqueUsers.length - newCount,
        });
      }
      return months;
    },
  });

  return (
    <AdminLayout>
      <div className="space-y-6 sm:space-y-8 animate-fade-in">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight">Аналитика</h1>
          <p className="font-body text-sm text-muted-foreground mt-1">Детальная статистика салона</p>
        </div>

        {loadingRevenue ? (
          <ChartSkeleton />
        ) : (
        <Card className="p-4 sm:p-6 shadow-card">
          <h2 className="font-heading text-sm sm:text-base font-semibold mb-4 sm:mb-6">Выручка по месяцам</h2>
          <div className="h-[200px] sm:h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueByMonth}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(15, 55%, 60%)" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="hsl(15, 55%, 60%)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(240, 6%, 90%)" />
                <XAxis dataKey="name" tick={{ fontSize: isMobile ? 10 : 12 }} stroke="hsl(240, 5%, 46%)" />
                <YAxis tick={{ fontSize: 10 }} stroke="hsl(240, 5%, 46%)" tickFormatter={(v) => `${(v / 1000).toFixed(0)}к`} hide={isMobile} />
                <Tooltip formatter={(v: number) => [`${v.toLocaleString()} ₽`, "Выручка"]} />
                <Area type="monotone" dataKey="value" stroke="hsl(15, 55%, 60%)" fill="url(#colorRev)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <Card className="p-4 sm:p-6 shadow-card">
            <h2 className="font-heading text-sm sm:text-base font-semibold mb-4 sm:mb-6">Распределение услуг</h2>
            {serviceDistribution.length > 0 ? (
              <>
                <div className="h-[200px] sm:h-[250px] flex items-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={serviceDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={isMobile ? 70 : 90} innerRadius={isMobile ? 40 : 50} strokeWidth={0}>
                        {serviceDistribution.map((entry: any, i: number) => (<Cell key={i} fill={entry.color} />))}
                      </Pie>
                      <Tooltip formatter={(v: number) => [`${v}%`, ""]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-3 sm:gap-4 justify-center mt-3 sm:mt-4">
                  {serviceDistribution.map((s: any) => (
                    <div key={s.name} className="flex items-center gap-2">
                      <div className="h-3 w-3 rounded-full" style={{ background: s.color }} />
                      <span className="font-ui text-[10px] sm:text-xs text-muted-foreground">{s.name} ({s.value}%)</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="font-body text-sm text-muted-foreground text-center py-12">Нет данных</p>
            )}
          </Card>

          <Card className="p-4 sm:p-6 shadow-card">
            <h2 className="font-heading text-sm sm:text-base font-semibold mb-4 sm:mb-6">Выручка по мастерам</h2>
            {revenueByMaster.length > 0 ? (
              <div className="h-[220px] sm:h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenueByMaster} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(240, 6%, 90%)" />
                    <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(240, 5%, 46%)" tickFormatter={(v) => `${(v / 1000).toFixed(0)}к`} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: isMobile ? 10 : 12 }} stroke="hsl(240, 5%, 46%)" width={isMobile ? 70 : 100} />
                    <Tooltip formatter={(v: number) => [`${v.toLocaleString()} ₽`, "Выручка"]} />
                    <Bar dataKey="value" fill="hsl(15, 55%, 60%)" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="font-body text-sm text-muted-foreground text-center py-12">Нет данных</p>
            )}
          </Card>
        </div>

        <Card className="p-4 sm:p-6 shadow-card">
          <h2 className="font-heading text-sm sm:text-base font-semibold mb-4 sm:mb-6">Клиенты: новые vs повторные</h2>
          <div className="h-[200px] sm:h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={clientsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(240, 6%, 90%)" />
                <XAxis dataKey="name" tick={{ fontSize: isMobile ? 10 : 12 }} stroke="hsl(240, 5%, 46%)" />
                <YAxis tick={{ fontSize: 10 }} stroke="hsl(240, 5%, 46%)" hide={isMobile} />
                <Tooltip />
                <Bar dataKey="new" name="Новые" fill="hsl(35, 65%, 65%)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="returning" name="Повторные" fill="hsl(15, 55%, 60%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default Analytics;
