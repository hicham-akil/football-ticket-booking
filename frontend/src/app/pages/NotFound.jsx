import { ErrorPage } from "./ErrorPage.jsx";

export function NotFound() {
  return <ErrorPage code={404} />;
}
