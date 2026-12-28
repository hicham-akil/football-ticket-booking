import { kickoff, money } from "../../../shared/lib/formatters.js";

// A cross-origin image without CORS permission makes the whole PNG unreadable.
function crest(src) {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    const timer = setTimeout(() => resolve(null), 2500);
    image.crossOrigin = "anonymous";
    image.referrerPolicy = "no-referrer";
    image.onload = () => {
      clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    image.src = src;
  });
}

export async function renderPass(ticket, qr) {
  const canvas = document.createElement("canvas");
  canvas.width = 2160;
  canvas.height = 960;
  const c = canvas.getContext("2d");
  c.scale(2, 2);
  const ink = "#111214",
    muted = "#52525b",
    brand = "#b45309";
  function label(
    value,
    x,
    y,
    size,
    weight = 600,
    color = ink,
    max = 700,
    align = "center",
  ) {
    c.font = weight + " " + size + "px Geist, sans-serif";
    c.textAlign = align;
    c.fillStyle = color;
    c.fillText(String(value ?? "-"), x, y, max);
  }
  function rule(x, y, end, bottom, color = "#e4e4e7") {
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(end, bottom);
    c.stroke();
  }
  function disc(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function team(name, image, x) {
    const title = name?.trim() || "Team to be confirmed";
    disc(x, 174, 64, "#ffffff86");
    disc(x, 174, 57, "#ffffff");
    if (image && image.naturalWidth && image.naturalHeight) {
      const ratio = 88 / Math.max(image.naturalWidth, image.naturalHeight);
      const w = image.naturalWidth * ratio,
        h = image.naturalHeight * ratio;
      c.drawImage(image, x - w / 2, 174 - h / 2, w, h);
    } else {
      const words = title.split(/\s+/);
      const initials =
        words.length === 1
          ? title.slice(0, 3)
          : words
              .slice(0, 3)
              .map((word) => word[0])
              .join("");
      label(initials.toUpperCase(), x, 185, 32, 850, ink, 88);
    }
    label(title, x, 276, 29, 800, ink, 316);
  }

  c.fillStyle = "#fff";
  c.fillRect(0, 0, 1080, 480);
  c.beginPath();
  c.roundRect(5, 5, 1070, 470, 24);
  c.strokeStyle = "#d4d4d8";
  c.lineWidth = 2;
  c.stroke();
  c.clip();
  const wash = c.createLinearGradient(0, 100, 760, 300);
  wash.addColorStop(0, "#ffc77d");
  wash.addColorStop(0.45, "#fdf0d3");
  wash.addColorStop(1, "#bfe3e6");
  c.fillStyle = wash;
  c.fillRect(5, 72, 770, 270);
  c.imageSmoothingEnabled = false;
  c.drawImage(qr, 811, 98, 228, 228);
  c.imageSmoothingEnabled = true;
  const [home, away] = await Promise.all([
    crest(ticket.homeTeamCrestUrl),
    crest(ticket.awayTeamCrestUrl),
    document.fonts.ready,
  ]);
  // Pitch markings behind the two crests.
  c.strokeStyle = "#ffffff85";
  c.strokeRect(24, 87, 732, 240);
  c.strokeRect(24, 140, 64, 134);
  c.strokeRect(692, 140, 64, 134);
  c.beginPath();
  c.arc(390, 207, 65, 0, Math.PI * 2);
  c.stroke();
  rule(390, 87, 390, 327, "#ffffff85");
  disc(390, 207, 30, ink);
  label("VS", 390, 214, 20, 800, "white");
  team(ticket.homeTeamName, home, 207);
  team(ticket.awayTeamName, away, 573);
  label(
    [ticket.stadiumName, ticket.stadiumCity].filter(Boolean).join("  -  ") ||
      "Venue to be confirmed",
    390,
    310,
    18,
    600,
    muted,
    674,
  );
  label("Foot", 34, 49, 30, 850, ink, 120, "left");
  label("Pass", 34 + c.measureText("Foot").width, 49, 30, 850, brand, 120, "left");
  label(
    ticket.competitionName || ticket.competitionCode || "Match ticket",
    745,
    46,
    20,
    700,
    ink,
    520,
    "right",
  );

  const details = [
    ["KICKOFF", kickoff(ticket.kickoffAt), 34, 258],
    ["SECTION", ticket.zoneName, 324, 166],
    ["ROW", ticket.seatRow, 520, 78],
    ["SEAT", ticket.seatNumber, 638, 104],
  ];
  for (const [key, value, x, width] of details) {
    if (x !== 34) rule(x - 16, 375, x - 16, 441);
    label(key, x, 393, 14, 700, muted, width, "left");
    label(value, x, 428, key === "KICKOFF" ? 21 : 25, 750, ink, width, "left");
  }
  c.setLineDash([6, 7]);
  rule(775, 5, 775, 475, "#a1a1aa");
  c.setLineDash([]);
  for (const y of [5, 475]) disc(775, y, 13, "#fff");
  label("ENTRY TICKET", 925, 45, 15, 750, brand);
  label("#" + ticket.id, 925, 83, 30, 800, ink, 232);
  label("Keep this code private", 925, 345, 15, 500, muted);
  rule(810, 368, 1040, 368);
  label("PRICE PAID", 925, 399, 14, 700, muted);
  label(money(ticket.pricePaid ?? ticket.originalPrice), 925, 439, 31, 850, ink, 240);
  return canvas.toDataURL("image/png");
}
