import { createContext, useContext } from "react";

export const PaymentCapabilities = createContext(false);
export const useSandboxPayments = () => useContext(PaymentCapabilities);
