import { useState } from "react";
import { LoginRegisterForm } from "../components/LoginRegisterForm.jsx";

export function LoginRegister() {
  const [register, setRegister] = useState(false);
  return (
    <section className="mx-auto my-2 grid min-h-[620px] w-full max-w-auth overflow-hidden rounded-hero border border-divider bg-canvas min-[801px]:grid-cols-2">
      <aside className="relative isolate hidden flex-col justify-end p-9 text-canvas min-[801px]:flex">
        <img
          src={register ? "/auth-register.svg" : "/auth.svg"}
          alt=""
          className="absolute inset-0 -z-20 size-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-b from-transparent from-55% to-black/80" />
        <h2 className="max-w-[350px] text-auth">Your seat at the stadium awaits.</h2>
        <p className="text-divider">
          Personalized tickets, QR codes and official resale.
        </p>
      </aside>
      <div className="m-auto w-full min-w-0 max-w-[440px] p-6 min-[801px]:p-10">
        <div className="text-wordmark font-extrabold tracking-wordmark">
          Foot<span className="text-brand">Pass</span>
        </div>
        <h1 className="mt-6 mb-1 text-auth">
          {register ? "Create an account" : "Sign in"}
        </h1>
        <p className="mb-5 text-muted-foreground">
          {register
            ? "Enter a few details to start booking your tickets."
            : "Welcome back."}
        </p>
        <LoginRegisterForm register={register} setRegister={setRegister} />
      </div>
    </section>
  );
}
