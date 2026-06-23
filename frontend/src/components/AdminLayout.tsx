import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AdminSidebar from "./AdminSidebar";
import { useAuth } from "@/contexts/AuthContext";
import { Menu, X, LayoutDashboard, Users, CalendarDays, Scissors, UserCheck, Megaphone, BarChart3, FileText, Settings, LogOut } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import Logo from "@/components/Logo";
import { useSalonSettings } from "@/hooks/useSalonSettings";

const mobileNavItems = [
  { label: "Главная", path: "/admin", icon: LayoutDashboard },
  { label: "Клиенты", path: "/admin/clients", icon: Users },
  { label: "Записи", path: "/admin/booking", icon: CalendarDays },
  { label: "Услуги", path: "/admin/services", icon: Scissors },
  { label: "Мастера", path: "/admin/masters", icon: UserCheck },
  { label: "Маркетинг", path: "/admin/marketing", icon: Megaphone },
  { label: "Аналитика", path: "/admin/analytics", icon: BarChart3 },
  { label: "Отчёты", path: "/admin/reports", icon: FileText },
  { label: "Настройки", path: "/admin/settings", icon: Settings },
];

interface AdminLayoutProps {
  children: React.ReactNode;
}

function useIsCompact() {
  const [isCompact, setIsCompact] = useState<boolean>(false);
  useEffect(() => {
    const mql = window.matchMedia("(max-width: 1023px)");
    const onChange = () => setIsCompact(mql.matches);
    mql.addEventListener("change", onChange);
    setIsCompact(mql.matches);
    return () => mql.removeEventListener("change", onChange);
  }, []);
  return isCompact;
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

const AdminLayout = ({ children }: AdminLayoutProps) => {
  const { profile, signOut } = useAuth();
  const isCompact = useIsCompact();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const salon = useSalonSettings();

  // Close menu on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const handleNav = (path: string) => {
    navigate(path);
    setMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-background gradient-mesh">
      {/* Desktop sidebar — hidden below lg (1024px) */}
      {!isCompact && (
        <div className="fixed left-0 top-0 z-30">
          <AdminSidebar />
        </div>
      )}

      <main className={`${isCompact ? "" : "pl-60"} min-h-screen`}>
        {/* Top bar */}
        <header className="sticky top-0 z-30 glass border-b border-border/50">
          <div className="flex items-center justify-between px-4 lg:px-8 py-3">
            {isCompact ? (
              <div className="flex items-center gap-2">
                <button onClick={() => setMenuOpen(!menuOpen)} className="p-2 -ml-2 text-foreground">
                  {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
                <Logo size="sm" className="text-primary" />
                <span className="font-heading text-sm font-bold">{salon.name}</span>
              </div>
            ) : (
              <div className="flex-1" />
            )}
            <div className="flex items-center gap-3">
              {isCompact && <ThemeToggle />}
              <div className="h-8 w-8 rounded-xl gradient-primary flex items-center justify-center">
                <span className="font-ui text-xs font-bold text-primary-foreground">
                  {(shortName(profile) || "А").charAt(0)}
                </span>
              </div>
              {!isCompact && (
                <div>
                  <p className="font-ui text-sm font-medium leading-none">
                    {shortName(profile) || "Администратор"}
                  </p>
                  <p className="font-ui text-xs text-muted-foreground mt-0.5">
                    Администратор
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Compact dropdown menu from header */}
          {isCompact && menuOpen && (
            <div className="border-t border-border/50 bg-background/95 backdrop-blur-xl animate-fade-in">
              <nav className="grid grid-cols-3 gap-1 p-3">
                {mobileNavItems.map((item) => {
                  const isActive = location.pathname === item.path;
                  return (
                    <button
                      key={item.path}
                      onClick={() => handleNav(item.path)}
                      className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl transition-all text-center ${
                        isActive
                          ? "bg-primary/10 text-primary font-semibold"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      <item.icon className="h-5 w-5" />
                      <span className="font-ui text-[11px] leading-tight">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="px-4 pb-3 pt-1 border-t border-border/30">
                <button
                  onClick={async () => { await signOut(); navigate("/"); }}
                  className="w-full flex items-center justify-center gap-2 py-2 rounded-xl font-ui text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Выйти</span>
                </button>
              </div>
            </div>
          )}
        </header>

        {/* Click-away overlay */}
        {isCompact && menuOpen && (
          <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
        )}

        <div className="px-4 lg:px-8 py-4 lg:py-6">
          {children}
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;
