/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        mono: ["'JetBrains Mono'", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        display: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      colors: {
        acid: "#c6ff00",
        cyan: "#00e5ff",
        magenta: "#ff00d4",
        danger: "#ff3b30",
        ink: "#000000",
        panel: "#0a0a0a",
        edge: "#1c1c1c",
      },
      borderWidth: {
        "3": "3px",
      },
      boxShadow: {
        hard: "6px 6px 0 #000",
        "hard-acid": "6px 6px 0 #c6ff00",
        "hard-cyan": "6px 6px 0 #00e5ff",
        "hard-white": "4px 4px 0 #fff",
      },
    },
  },
  plugins: [],
};
