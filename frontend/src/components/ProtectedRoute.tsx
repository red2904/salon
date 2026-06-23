import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";

interface Props {
  children: React.ReactNode;
  adminOnly?: boolean;
  masterOnly?: boolean;
}

const ProtectedRoute = ({ children, adminOnly, masterOnly }: Props) => {
  const { user, loading, isAdmin, isMaster } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="font-ui text-sm text-muted-foreground">Загрузка...</p>
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/cabinet" replace />;
  if (masterOnly && !isMaster) return <Navigate to="/cabinet" replace />;

  return <>{children}</>;
};

export default ProtectedRoute;
