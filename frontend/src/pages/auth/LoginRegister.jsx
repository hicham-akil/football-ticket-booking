import { narrowCardStyle } from "../../components/ui/card.js";
import React, { useState } from "react";
import { LoginRegisterForm } from "../../components/shared/LoginRegisterForm.jsx";

export function LoginRegister() {
  const [register, setRegister] = useState(false);
  return (
    <section className={narrowCardStyle}>
      <h1>{register ? "Create an account" : "Sign in"}</h1>
      <LoginRegisterForm register={register} setRegister={setRegister} />
    </section>
  );
}
