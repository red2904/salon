import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import Cabinet from "./pages/Cabinet";
import MasterCabinet from "./pages/MasterCabinet";
import Index from "./pages/Index";
import Booking from "./pages/Booking";
import Services from "./pages/Services";
import Clients from "./pages/Clients";
import Masters from "./pages/Masters";
import Marketing from "./pages/Marketing";
import Analytics from "./pages/Analytics";
import Reports from "./pages/Reports";
import AdminSettings from "./pages/AdminSettings";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/cabinet" element={<ProtectedRoute><Cabinet /></ProtectedRoute>} />
              <Route path="/master" element={<ProtectedRoute masterOnly><MasterCabinet /></ProtectedRoute>} />

              {/* Admin */}
              <Route path="/admin" element={<ProtectedRoute adminOnly><Index /></ProtectedRoute>} />
              <Route path="/admin/booking" element={<ProtectedRoute adminOnly><Booking /></ProtectedRoute>} />
              <Route path="/admin/services" element={<ProtectedRoute adminOnly><Services /></ProtectedRoute>} />
              <Route path="/admin/clients" element={<ProtectedRoute adminOnly><Clients /></ProtectedRoute>} />
              <Route path="/admin/masters" element={<ProtectedRoute adminOnly><Masters /></ProtectedRoute>} />
              <Route path="/admin/marketing" element={<ProtectedRoute adminOnly><Marketing /></ProtectedRoute>} />
              <Route path="/admin/analytics" element={<ProtectedRoute adminOnly><Analytics /></ProtectedRoute>} />
              <Route path="/admin/reports" element={<ProtectedRoute adminOnly><Reports /></ProtectedRoute>} />
              <Route path="/admin/settings" element={<ProtectedRoute adminOnly><AdminSettings /></ProtectedRoute>} />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
