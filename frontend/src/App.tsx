import { useEffect, useState } from "react";

import { AppShell } from "./components/AppShell";
import { AdminPage } from "./pages/AdminPage";
import { UserPage } from "./pages/UserPage";

type AppRoute = "/" | "/admin";

const getCurrentRoute = (): AppRoute => (window.location.pathname === "/admin" ? "/admin" : "/");

export default function App() {
  const [route, setRoute] = useState<AppRoute>(getCurrentRoute);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(getCurrentRoute());
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  return (
    <AppShell route={route}>
      {route === "/admin" ? <AdminPage /> : <UserPage />}
    </AppShell>
  );
}
