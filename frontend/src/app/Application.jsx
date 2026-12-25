import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "../features/auth/hooks/AuthContext.jsx";
import { FlashProvider } from "../shared/hooks/FlashContext.jsx";
import { App } from "./App.jsx";

export function Application({ Router = BrowserRouter, ...routerProps }) {
  return (
    <Router {...routerProps}>
      <FlashProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </FlashProvider>
    </Router>
  );
}
