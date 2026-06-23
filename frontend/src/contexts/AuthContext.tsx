import { createContext, useContext, useEffect, useState } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { authApi } from "@/lib/api";

interface Profile {
  full_name: string;
  first_name: string;
  last_name: string;
  patronymic: string;
  phone: string;
  birth_date: string | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  isMaster: boolean;
  masterId: string | null;
  profile: Profile | null;
  signOut: () => Promise<void>;
  refetchProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  isAdmin: false,
  isMaster: false,
  masterId: null,
  profile: null,
  signOut: async () => {},
  refetchProfile: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isMaster, setIsMaster] = useState(false);
  const [masterId, setMasterId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const normalizeProfile = (profile: any): Profile | null => {
    if (!profile) return null;

    return {
      full_name: profile.full_name ?? profile.fullName ?? "",
      first_name: profile.first_name ?? profile.firstName ?? "",
      last_name: profile.last_name ?? profile.lastName ?? "",
      patronymic: profile.patronymic ?? "",
      phone: profile.phone ?? "",
      birth_date: profile.birth_date
        ?? (profile.birthDate ? String(profile.birthDate).slice(0, 10) : null),
    };
  };

  const fetchUserData = async (userId: string) => {
    try {
      const me = await authApi.me();

      if (!me || me.id !== userId) {
        throw new Error("Не удалось получить текущего пользователя");
      }

      const roles = (me.roles || []).map((role) => String(role).toLowerCase());

      setIsAdmin(roles.includes("admin"));
      setIsMaster(roles.includes("master"));
      setMasterId(me.master?.id ?? null);
      setProfile(normalizeProfile(me.profile));
    } catch (e) {
      console.error("Error fetching user data:", e);
      setIsAdmin(false);
      setIsMaster(false);
      setMasterId(null);
      setProfile(null);
    }
  };

  useEffect(() => {
    const bootstrap = async () => {
      setLoading(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();

        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          await fetchUserData(session.user.id);
        } else {
          setIsAdmin(false);
          setIsMaster(false);
          setMasterId(null);
          setProfile(null);
        }
      } finally {
        setLoading(false);
      }
    };

    bootstrap();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        (async () => {
          setLoading(true);
          try {
            setSession(session);
            setUser(session?.user ?? null);

            if (session?.user) {
              await fetchUserData(session.user.id);
            } else {
              setIsAdmin(false);
              setIsMaster(false);
              setMasterId(null);
              setProfile(null);
            }
          } finally {
            setLoading(false);
          }
        })();
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const refetchProfile = async () => {
    if (user) await fetchUserData(user.id);
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, isAdmin, isMaster, masterId, profile, signOut, refetchProfile }}>
      {children}
    </AuthContext.Provider>
  );
};
