import AdminLayout from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, FileText, Banknote, Users, Scissors, Megaphone } from "lucide-react";

const reports = [
  { title: "Отчёт по выручке", desc: "Выручка по дням, мастерам и услугам", icon: Banknote, period: "Март 2026" },
  { title: "Отчёт по клиентам", desc: "Новые, повторные и ушедшие клиенты", icon: Users, period: "Март 2026" },
  { title: "Отчёт по услугам", desc: "Популярность и динамика услуг", icon: Scissors, period: "Март 2026" },
  { title: "Отчёт по маркетингу", desc: "Эффективность кампаний и акций", icon: Megaphone, period: "Март 2026" },
];

const Reports = () => {
  return (
    <AdminLayout>
      <div className="space-y-6 sm:space-y-8 animate-fade-in">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight">Отчёты</h1>
          <p className="font-body text-sm text-muted-foreground mt-1">Формирование и экспорт отчётов</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
          {reports.map((r, i) => (
            <Card key={i} className="p-4 sm:p-6 shadow-card hover:shadow-elevated transition-shadow">
              <div className="flex items-start gap-3 sm:gap-4">
                <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                  <r.icon className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-heading text-sm sm:text-base font-semibold">{r.title}</h3>
                  <p className="font-body text-xs sm:text-sm text-muted-foreground mt-1">{r.desc}</p>
                  <p className="font-ui text-[10px] sm:text-xs text-muted-foreground mt-1 sm:mt-2">Период: {r.period}</p>
                  <div className="flex gap-2 mt-3 sm:mt-4">
                    <Button variant="outline" size="sm" className="text-xs"><Download className="h-3.5 w-3.5 mr-1" />Excel</Button>
                    <Button variant="outline" size="sm" className="text-xs"><FileText className="h-3.5 w-3.5 mr-1" />PDF</Button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
};

export default Reports;
