import { createRoot } from "react-dom/client";
import "./styles/index.css";

async function start() {
  const container = document.getElementById("root");
  const root = createRoot(container);

  if (import.meta.env.DEV) {
    if (location.pathname === "/ui-kit") {
      const { UiKit } = await import("./dev/UiKit.jsx");
      root.render(<UiKit />);
      return;
    }
    const params = new URLSearchParams(location.search);
    if (params.get("demo") === "1") {
      const demo = await import("./dev/demo.js");
      demo.isolateDemo();
      await demo.installDemo(params);
      const { Demo } = await import("./dev/DemoPreview.jsx");
      container.classList.add("legacy-ui");
      root.render(<Demo />);
      return;
    }
  }
  container.classList.add("legacy-ui");
  const { Application } = await import("./app/Application.jsx");
  root.render(<Application />);
}
start();
