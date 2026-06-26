import { useAuthContext } from "../context/AuthContext";

/**
 * Convenience hook — re-exports AuthContext values.
 * Usage: const { user, isAuthenticated, login, logout } = useAuth();
 */
export const useAuth = () => useAuthContext();
