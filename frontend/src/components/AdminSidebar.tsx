import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  LayoutDashboard, Users, CalendarDays, Scissors, UserCheck,
  Megaphone, BarChart3, FileText, Settings, LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import ThemeToggle from "@/components/ThemeToggle";
import Logo from "@/components/Logo";
import { useSalonSettings } from "@/hooks/useSalonSettings";

const navSections = [
  {
    label: "Основное",
    items: [
      { label: "Главная", path: "/admin", icon: LayoutDashboard },
      { label: "Клиенты", path: "/admin/clients", icon: Users },
      { label: "Записи", path: "/admin/booking", icon: CalendarDays },
    ],
  },
  {
    label: "Управление",
    items: [
      { label: "Услуги", path: "/admin/services", icon: Scissors },
      { label: "Мастера", path: "/admin/masters", icon: UserCheck },
    ],
  },
  {
    label: "Бизнес",
    items: [
      { label: "Маркетинг", path: "/admin/marketing", icon: Megaphone },
      { label: "Аналитика", path: "/admin/analytics", icon: BarChart3 },
      { label: "Отчёты", path: "/admin/reports", icon: FileText },
    ],
  },
  {
    label: "Система",
    items: [
      { label: "Настройки", path: "/admin/settings", icon: Settings },
    ],
  },
];

interface AdminSidebarProps {
  onClose?: () => void;
}

function shortName(profile: any) {
  if (!profile) return "Администратор";

  return [
    profile.last_name,
    profile.first_name?.[0] && `${profile.first_name[0]}.`,
    profile.patronymic?.[0] && `${profile.patronymic[0]}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

const AdminSidebar = ({ onClose }: AdminSidebarProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, profile } = useAuth();
  const salon = useSalonSettings();

  const handleNav = (path: string) => {
    navigate(path);
    onClose?.();
  };

  return (
    <aside className="h-screen w-60 bg-sidebar flex flex-col">
      {/* Logo */}
      <div className="px-5 py-5 flex items-center gap-3 min-h-[64px]">
        <Logo size="sm" className="text-sidebar-primary" />
        <div className="min-w-0">
          <h1 className="font-heading text-base font-bold text-sidebar-primary-foreground tracking-tight leading-tight">
            {salon.name}
          </h1>
          <p className="font-ui text-[10px] text-sidebar-muted leading-tight mt-0.5 truncate">
            Управление салоном
          </p>
        </div>
      </div>

      <div className="mx-4 border-t border-sidebar-border" />

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 space-y-5 py-4">
        {navSections.map((section) => (
          <div key={section.label}>
            <p className="font-ui text-[10px] uppercase tracking-[0.15em] text-sidebar-muted px-3 mb-2 font-medium">
              {section.label}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <button
                    key={item.path}
                    onClick={() => handleNav(item.path)}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2 rounded-xl font-ui text-[13px] transition-all duration-200",
                      isActive
                        ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
                        : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
                    )}
                  >
                    <item.icon className="h-[18px] w-[18px] shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User + theme */}
      <div className="border-t border-sidebar-border px-4 py-4">
        <div className="mb-3 px-1 flex items-center justify-between">
          <div>
            <p className="font-ui text-[10px] text-sidebar-muted uppercase tracking-wider">Администратор</p>
            <p className="font-heading text-sm font-semibold text-sidebar-foreground mt-0.5 truncate">
              {shortName(profile) || "Администратор"}
            </p>
          </div>
          <ThemeToggle />
        </div>
        <button
          onClick={async () => { await signOut(); navigate("/"); }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl font-ui text-[13px] text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          <span>Выйти</span>
        </button>
      </div>
    </aside>
  );
};

export default AdminSidebar;
