import { useAuth } from "../hooks/AuthContext.jsx";
import { Button } from "../../../shared/ui/button.jsx";

export function LogoutButton() {
  const { logout } = useAuth();

  return <Button onClick={() => logout().catch(() => {})}>Sign out</Button>;
}
