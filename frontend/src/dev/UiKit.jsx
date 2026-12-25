import { Select } from "../shared/ui/select.jsx";
import { useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  CircleAlert,
  CheckCircle2,
  Ticket,
  Search,
  RotateCw,
  Inbox,
  Clock3,
} from "lucide-react";
import { Button, buttonVariants } from "../shared/ui/button.jsx";
import { Card } from "../shared/ui/card.jsx";
import { Input, NativeSelect, Field } from "../shared/ui/controls.jsx";
import { Badge, StatusBadge, statusBadgeMap } from "../shared/ui/badge.jsx";
import { Tabs, TabsTrigger, TabsList, TabsContent } from "../shared/ui/tabs.jsx";
import { Skeleton } from "../shared/ui/skeleton.jsx";
import { PaginationBar } from "../shared/ui/pagination.jsx";
import { Countdown } from "../shared/ui/countdown.jsx";
import { money } from "../shared/lib/formatters.js";

const variants = ["primary", "outline", "ghost", "destructive", "inverse"];
const states = ["Ready", "Loading", "Empty", "Error"];
const fixtures = [
  ["Atlas Athletic", "Coastal United"],
  ["Rabat Stars", "Marrakesh City"],
];
function Preview() {
  const [page, setPage] = useState(0);
  const [state, setState] = useState("Ready");
  const [expiry] = useState(() => Date.now() + 600000);
  return (
    <section aria-label="Fixture preview" className="grid gap-4">
      <Tabs value={state} onValueChange={setState}>
        <TabsList aria-label="Preview state">
          {states.map((name) => (
            <TabsTrigger key={name} value={name}>
              {name}
            </TabsTrigger>
          ))}
        </TabsList>
        {states.map((name) => (
          <TabsContent key={name} value={name} className="mt-4">
            <Card
              className="grid min-h-44 items-center gap-4 md:grid-cols-[1fr_260px]"
              aria-busy={name === "Loading"}
            >
              {name === "Ready" && (
                <>
                  <div className="grid gap-2">
                    <Badge className="w-fit" tone="success">
                      <CheckCircle2 size={14} />
                      Booking open
                    </Badge>
                    <h3 className="text-section">{fixtures[page].join(" vs ")}</h3>
                    <p className="flex items-center gap-2 text-meta text-muted-foreground">
                      <CalendarDays size={16} /> Atlas Cup · Atlas Arena
                    </p>
                  </div>
                  <div className="grid gap-2">
                    <Countdown expiry={expiry} />
                    <Button onClick={() => setPage(1 - page)}>
                      Next fixture <ArrowRight />
                    </Button>
                  </div>
                </>
              )}
              {name === "Loading" && (
                <>
                  <div role="status">
                    <span className="sr-only">Loading matches…</span>
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="my-3 h-6 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                  <Skeleton className="h-24" />
                </>
              )}
              {name === "Empty" && (
                <p role="status" className="flex items-center gap-2">
                  <Inbox />
                  No matches found.
                </p>
              )}
              {name === "Error" && (
                <>
                  <p role="alert" className="flex items-center gap-2 text-danger">
                    <CircleAlert />
                    Could not load matches.
                  </p>
                  <Button variant="outline" onClick={() => setState("Ready")}>
                    <RotateCw />
                    Try again
                  </Button>
                </>
              )}
            </Card>
          </TabsContent>
        ))}
      </Tabs>
      <PaginationBar
        data={{ totalPages: 2, last: page === 1 }}
        page={page}
        setPage={setPage}
        disabled={state !== "Ready"}
      />
    </section>
  );
}

export function UiKit() {
  const [attempt, setAttempt] = useState(0);
  const [invalid, setInvalid] = useState(true);
  const [busy, setBusy] = useState(false);
  return (
    <div className="fp-canvas min-h-screen">
      <main className="fp-shell grid gap-6">
        <header className="flex items-center justify-between">
          <strong className="text-wordmark font-extrabold tracking-wordmark">
            Foot<span className="text-brand">Pass</span>
          </strong>
          <a href="/matches?demo=1" className={buttonVariants({ variant: "outline" })}>
            Open demo
            <ArrowRight />
          </a>
        </header>
        <section className="grid items-center gap-6 rounded-hero bg-discovery p-6 lg:grid-cols-[1fr_380px] lg:p-10">
          <div>
            <p className="mb-2 text-meta font-semibold text-brand">Development preview</p>
            <h1 className="text-hero">UI kit</h1>
            <p>Controls, forms and booking states</p>
          </div>
          <div className="fp-inverse flex flex-wrap items-center justify-between gap-4 rounded-panel p-5">
            <div>
              <div className="flex items-center gap-2 text-meta text-highlight">
                <Ticket size={16} />2 seats
              </div>
              <strong className="text-price tracking-price">{money(200)}</strong>
            </div>
            <Button variant="inverse" onClick={() => setBusy(!busy)}>
              Toggle loading
            </Button>
          </div>
        </section>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card>
            <h2>Buttons</h2>
            <div className="grid gap-2">
              {variants.map((variant) => (
                <div
                  key={variant}
                  className={
                    "flex flex-wrap items-center gap-2 rounded-control p-2 max-[480px]:grid max-[480px]:grid-cols-2 max-[480px]:justify-items-center " +
                    (variant === "inverse" ? "fp-inverse" : "")
                  }
                >
                  <Button variant={variant} loading={busy} onClick={() => setBusy(true)}>
                    {variant[0].toUpperCase() + variant.slice(1)}
                  </Button>
                  <Button size="sm" variant={variant} disabled>
                    Disabled
                  </Button>
                  <Button
                    size="icon"
                    variant={variant}
                    aria-label={"Search · " + variant}
                    onClick={() => document.getElementById("team").focus()}
                  >
                    <Search />
                  </Button>
                  <Button variant={variant} loading>
                    Saving
                  </Button>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <h2>Form fields</h2>
            <form
              className="grid gap-4"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                setAttempt((n) => n + 1);
                if (invalid) event.currentTarget.elements.email.focus();
              }}
            >
              <Field label="Team" hint="Search by team name.">
                <Input id="team" placeholder="Team name" />
              </Field>
              <Field label="Competition">
                <Select
                  name="competition"
                  options={[
                    { value: "", label: "All" },
                    { value: "cup", label: "Atlas Cup" },
                  ]}
                />
              </Field>
              <Field
                label="Email"
                submitCount={attempt}
                error={
                  attempt > 0 && invalid ? "Enter a valid email address." : undefined
                }
              >
                <Input
                  name="email"
                  required
                  type="email"
                  defaultValue="amal"
                  onChange={(event) => setInvalid(!event.target.validity.valid)}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Venue">
                  <Input disabled value="Atlas Arena" />
                </Field>
                <Field label="Zone">
                  <NativeSelect disabled>
                    <option>North</option>
                  </NativeSelect>
                </Field>
              </div>
              <Button type="submit">Validate</Button>
            </form>
          </Card>
        </div>
        <section className="grid gap-4">
          <h2 className="m-0">Booking states & status badges</h2>
          <div className="flex flex-wrap gap-2">
            {Object.keys(statusBadgeMap).map((status) => (
              <StatusBadge key={status} status={status} />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>Neutral</Badge>
            <Badge tone="success">
              <CheckCircle2 />
              Success
            </Badge>
            <Badge tone="warning">
              <Clock3 />
              Warning
            </Badge>
            <Badge tone="danger">
              <CircleAlert />
              Danger
            </Badge>
          </div>
          <Tabs defaultValue="stadiums">
            <TabsList variant="pills" aria-label="Pill tabs">
              <TabsTrigger variant="pills" value="stadiums">
                Stadiums
              </TabsTrigger>
              <TabsTrigger variant="pills" value="zones">
                Zones
              </TabsTrigger>
              <TabsTrigger variant="pills" value="teams">
                Teams
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <Preview />
        </section>
      </main>
    </div>
  );
}
