import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/**
 * Wraps admin-only routes. Any authenticated user whose role is not ADMIN or
 * SUPER_ADMIN is silently redirected to the elections list. The initializing
 * guard prevents a flash-redirect before the token refresh finishes.
 */
export default function AdminRoute() {
  const { user, initializing } = useAuth();

  if (initializing) return null;

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  if (!isAdmin) return <Navigate to="/" replace />;

  return <Outlet />;
}
