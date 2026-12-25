import { clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "legend",
            "meta",
            "control",
            "subsection",
            "body",
            "section",
            "wordmark",
            "price",
            "auth",
            "page",
            "hero",
          ],
        },
      ],
    },
  },
});

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
