import { MemoryRouter } from "react-router-dom";
import { Application } from "../app/Application.jsx";
export function Demo() {
  return (
    <>
      <div className="bg-warning-soft p-2 text-center text-control text-warning">
        Demo mode is read-only.{" "}
        <a className="underline" href="/ui-kit">
          UI kit
        </a>
      </div>
      <Application
        Router={MemoryRouter}
        initialEntries={[location.pathname + location.search]}
      />
    </>
  );
}
