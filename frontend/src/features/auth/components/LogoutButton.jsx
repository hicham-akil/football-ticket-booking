import { LogOut } from "lucide-react";
import { useAuth } from "../hooks/AuthContext.jsx";
import { Button } from "../../../shared/ui/button.jsx";
export function LogoutButton() {
  const { logout } = useAuth();
  return (
    <Button
      variant="ghost"
      size="icon"
      title="Sign out"
      aria-label="Sign out"
      onClick={() => logout().catch(() => {})}
    >
      <LogOut aria-hidden="true" />
    </Button>
  );
}
