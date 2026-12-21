import { useAuth } from "../../context/AuthContext.jsx";
import { Button } from "../ui/button.jsx";

export function LogoutButton() {
  const { logout } = useAuth();

  return <Button onClick={() => logout().catch(() => {})}>Sign out</Button>;
}
