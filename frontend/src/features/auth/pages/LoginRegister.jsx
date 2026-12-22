import { useLocation } from "react-router-dom";
import { LoginRegisterForm } from "../components/LoginRegisterForm.jsx";

export function LoginRegister() {
  const register = useLocation().hash === "#register";
  return (
    <section className="mx-auto my-2 grid min-h-[558px] w-full max-w-[882px] overflow-hidden rounded-hero border border-divider bg-canvas min-[801px]:grid-cols-2">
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
      <div className="m-auto w-full min-w-0 max-w-[396px] p-5 min-[801px]:p-9">
        <h1 className="mb-1 text-auth">{register ? "Create an account" : "Sign in"}</h1>
        <p className="mb-4 text-muted-foreground">
          {register
            ? "Enter a few details to start booking your tickets."
            : "Welcome back."}
        </p>
        <LoginRegisterForm key={register} register={register} />
      </div>
    </section>
  );
}
