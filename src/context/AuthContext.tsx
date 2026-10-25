import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import {
  completeCustomerBusiness,
  signUpCustomer,
  type CustomerBusinessInput,
  type CustomerSignUpInput,
} from "../lib/auth/signUpCustomer.ts";
import { getSupabaseClient } from "../lib/supabase/client.ts";

export interface UserProfile {
  user_id: string;
  role_name: "Customer" | "Technician" | "Administrator";
  business_id: string | null;
  display_name: string;
  created_at: string;
}

export interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  signUpCustomer: (input: CustomerSignUpInput) => Promise<boolean>;
  completeCustomerBusiness: (input: CustomerBusinessInput) => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async (session: Session | null) => {
    setLoading(true);
    setUser(session?.user ?? null);
    setProfile(null);
    setError(null);

    if (!session?.user) {
      setLoading(false);
      return;
    }

    try {
      const { data, error: queryError } = await getSupabaseClient()
        .from("user_profiles")
        .select("user_id, role_name, business_id, display_name, created_at")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (queryError) throw queryError;
      if (data) {
        const roleName = data.role_name;
        if (roleName !== "Customer" && roleName !== "Technician" && roleName !== "Administrator") {
          throw new Error("The account profile has an unsupported role.");
        }
        setProfile({
          user_id: data.user_id,
          role_name: roleName,
          business_id: data.business_id,
          display_name: data.display_name,
          created_at: data.created_at,
        });
      }
    } catch (cause) {
      console.error("Failed to load the authenticated profile.", cause);
      setError("Unable to load the account profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error: sessionError } = await getSupabaseClient().auth.getSession();
      if (sessionError) throw sessionError;
      await loadProfile(data.session);
    } catch (cause) {
      console.error("Failed to refresh the authenticated profile.", cause);
      setError("Unable to load the account profile.");
      setLoading(false);
    }
  }, [loadProfile]);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    try {
      const client = getSupabaseClient();
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        if (active) void loadProfile(session);
      });
      unsubscribe = () => data.subscription.unsubscribe();
      void client.auth.getSession().then(({ data: sessionData, error: sessionError }) => {
        if (!active) return;
        if (sessionError) throw sessionError;
        return loadProfile(sessionData.session);
      }).catch((cause: unknown) => {
        if (!active) return;
        console.error("Failed to load the current session.", cause);
        setError("Unable to load the signed-in account.");
        setLoading(false);
      });
    } catch (cause) {
      console.error("Supabase client initialization failed.", cause);
      setError("Authentication is not configured.");
      setLoading(false);
    }
    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadProfile]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    profile,
    loading,
    error,
    signUpCustomer: async (input) => {
      const result = await signUpCustomer(input);
      if (!result.confirmationRequired) await refreshProfile();
      return result.confirmationRequired;
    },
    completeCustomerBusiness: async (input) => {
      await completeCustomerBusiness(input);
      await refreshProfile();
    },
    signInWithPassword: async (email, password) => {
      const { error: signInError } = await getSupabaseClient().auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) throw new Error("Unable to sign in with those details.", { cause: signInError });
    },
    signInWithGoogle: async () => {
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error: oauthError } = await getSupabaseClient().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (oauthError) throw new Error("Unable to start Google sign-in.", { cause: oauthError });
    },
    signOut: async () => {
      const { error: signOutError } = await getSupabaseClient().auth.signOut();
      if (signOutError) throw new Error("Unable to sign out.", { cause: signOutError });
    },
    refreshProfile,
  }), [user, profile, loading, error, refreshProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be rendered inside AuthProvider.");
  return context;
}
