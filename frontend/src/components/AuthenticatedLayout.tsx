import { Outlet } from "react-router-dom";
import type { AuthUser } from "../services/auth";
import { AppHeader } from "./AppHeader";

type AuthenticatedLayoutProps = {
  user: AuthUser;
  onLoggedOut: () => void;
};

export function AuthenticatedLayout({
  user,
  onLoggedOut,
}: AuthenticatedLayoutProps) {
  return (
    <>
      <AppHeader user={user} onLoggedOut={onLoggedOut} />
      <div className="pt-28">
        <Outlet />
      </div>
    </>
  );
}
