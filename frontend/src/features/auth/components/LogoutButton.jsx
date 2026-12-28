import { LogOut } from "lucide-react";
import { useAuth } from "../hooks/AuthContext.jsx";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
import { Button } from "../../../shared/ui/button.jsx";
export function LogoutButton() {
  const { logout } = useAuth();
  const flash = useFlash();
  return (
    <Button
      variant="ghost"
      size="icon"
      title="Sign out"
      aria-label="Sign out"
      onClick={() =>
        logout()
          .then((confirmed) => {
            if (confirmed) flash.info("Signed out.");
          })
          .catch(() => {})
      }
    >
      <LogOut aria-hidden="true" />
    </Button>
  );
}
