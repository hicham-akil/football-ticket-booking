// Only the explicitly requested preview document sees this in-memory storage.
// Install it before importing the application or restoring a session.
export function isolateDemo() {
  const values = new Map();
  Object.defineProperty(window, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
      clear: () => values.clear(),
    },
  });
}

export async function installDemo(params) {
  const { api, publicApi, saveSession } = await import("../shared/api/axios.js");
  const role = params.get("role") ?? "SUPPORTER";
  const profile = {
    id: 41,
    role,
    firstName: "Amal",
    lastName: "Idrissi",
    email: "amal@example.test",
  };
  if (["SUPPORTER", "MANAGEMENT", "ADMIN"].includes(role))
    saveSession({
      ...profile,
      accessToken: "preview-only",
      refreshToken: "preview-only",
    });

  const teams = ["Atlas Athletic", "Coastal United", "Rabat Stars", "Marrakesh City"].map(
    (name, index) => ({ id: index + 1, name }),
  );
  const competition = { id: 1, name: "Atlas Cup", country: "Morocco" };
  const stadium = { id: 1, name: "Atlas Arena", country: "Morocco", city: "Rabat" };
  const matches = teams.map((team, index) => ({
    id: index + 1,
    homeTeamName: team.name,
    awayTeamName: teams[(index + 1) % teams.length].name,
    competitionName: competition.name,
    stadiumName: stadium.name,
    stadiumCity: stadium.city,
    kickoffAt: new Date(Date.now() + (index + 1) * 86400000).toISOString(),
    published: true,
    status: "TIMED",
  }));
  const zones = ["North", "East", "South", "West"].map((zoneName, index) => ({
    id: index + 1,
    zoneId: index + 1,
    zoneName,
    name: zoneName,
    price: 100 + index * 25,
    availableSeats: 44,
    capacity: 48,
  }));
  function seats(matchId, zoneId) {
    const zone = zones.find((item) => item.zoneId === zoneId);
    if (!zone) return [];
    return Array.from({ length: 48 }, (_, i) => ({
      id: 1000 * matchId + zoneId * 100 + i,
      matchId,
      zoneId,
      zoneName: zone.name,
      price: zone.price,
      seatRow: "ABCD"[Math.floor(i / 12)],
      seatNumber: (i % 12) + 1,
      status: [7, 18, 32, 40].includes(i) ? "SOLD" : "AVAILABLE",
    }));
  }
  const tickets = matches.map((match) => ({
    ...match,
    matchId: match.id,
    zoneName: "North",
    seatRow: "A",
    seatNumber: match.id,
    price: 100,
    status: "VALID",
    ownerId: profile.id,
    originalPrice: 100,
  }));
  const listings = tickets.map(
    ({
      id,
      matchId,
      homeTeamName,
      awayTeamName,
      kickoffAt,
      zoneName,
      seatRow,
      seatNumber,
    }) => ({
      id,
      matchId,
      homeTeamName,
      awayTeamName,
      kickoffAt,
      zoneName,
      seatRow,
      seatNumber,
      status: "ACTIVE",
      price: 90,
    }),
  );
  const viewerListings = listings.map((item) => ({
    ...item,
    isSeller: false,
    isBuyer: false,
    canReserve: true,
    canWithdraw: false,
    canPay: false,
  }));
  const orders = tickets.map((ticket) => ({
    ...ticket,
    orderedAt: new Date().toISOString(),
    totalAmount: 100,
    status: "PAID",
    paymentStatus: "ACCEPTED",
    items: [ticket],
  }));
  const resources = {
    "/teams": teams,
    "/competitions": [competition],
    "/stadiums": [stadium],
    "/matches": matches,
    "/orders": orders,
    "/tickets/me": tickets,
    "/resale": listings,
    "/resale/viewer": viewerListings,
    "/resale/me": viewerListings.map((item) => ({
      ...item,
      isSeller: true,
      canReserve: false,
      canWithdraw: true,
    })),
    "/users/me": profile,
    "/users": [profile],
  };
  const state = params.get("state");
  if (location.pathname === "/cart" && role === "SUPPORTER" && state !== "empty") {
    sessionStorage.setItem(
      "footpass.booking." + profile.id,
      JSON.stringify({
        matchId: 1,
        seats: seats(1, 1).slice(0, 2),
        expiresAt: new Date(Date.now() + 600000).toISOString(),
      }),
    );
  }
  async function preview(config) {
    const path = config.url.split("?")[0];
    if (config.method !== "get") throw new Error("Demo mode is read-only.");
    if (state === "loading") await new Promise((resolve) => setTimeout(resolve, 15000));
    if (state === "error") throw new Error("Demo data unavailable.");
    const [, resource, id, section] = path.split("/");
    const matchId = Number(id);
    let value = Object.hasOwn(resources, path) ? resources[path] : undefined;
    if (resource === "matches" && matchId)
      value =
        section === "zones"
          ? zones
          : section === "seats"
            ? seats(matchId, Number(config.params?.zoneId))
            : matches.find((m) => m.id === matchId);
    if (resource === "stadiums" && section === "zones") value = zones;
    if (resource === "tickets" && matchId) value = tickets.find((t) => t.id === matchId);
    if (resource === "resale" && id === "viewer" && section)
      value = viewerListings.find((item) => item.id === Number(section));
    if (resource === "resale" && matchId) value = listings.find((l) => l.id === matchId);
    if (!value) throw new Error("No demo data for this screen.");
    if (Array.isArray(value))
      value = {
        content: state === "empty" ? [] : value,
        last: true,
        totalPages: 1,
        number: 0,
      };
    return { data: { data: value }, status: 200, statusText: "OK", headers: {}, config };
  }
  api.defaults.adapter = publicApi.defaults.adapter = preview;
}
