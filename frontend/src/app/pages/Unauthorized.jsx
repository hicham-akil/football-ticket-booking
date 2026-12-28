import { ErrorPage } from "./ErrorPage.jsx";

export function Unauthorized() {
  return <ErrorPage code={403} />;
}
