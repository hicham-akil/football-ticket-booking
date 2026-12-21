import { narrowCardStyle } from "../../../shared/ui/card.jsx";
import React, { useState } from "react";
import { LoginRegisterForm } from "../components/LoginRegisterForm.jsx";

export function LoginRegister() {
  const [register, setRegister] = useState(false);
  return (
    <section className={narrowCardStyle}>
      <h1>{register ? "Create an account" : "Sign in"}</h1>
      <LoginRegisterForm register={register} setRegister={setRegister} />
    </section>
  );
}
