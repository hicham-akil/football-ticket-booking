import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "../features/auth/hooks/AuthContext.jsx";
import { App } from "./App.jsx";

export function Application({ Router = BrowserRouter, ...routerProps }) {
  return (
    <Router {...routerProps}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </Router>
  );
}
