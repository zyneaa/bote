/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        mono: ["'JetBrains Mono'", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        display: ["'JetBrains Mono'", "ui-monospace", "monospace"],
        jersey: ["'Graduate'", "'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      colors: {
        base: "#cfdde6",
        input: "#c0d1dc",
        fg: "#0b1a26",
        accent: "#0b1a26",
        acid: "#c8d9e4",
        cyan: "#c8d9e4",
        magenta: "#ff00d4",
        danger: "#ff3b30",
        ink: "#000000",
        panel: "#cbdbe5",
        edge: "#b6c9d6",
      },
      borderWidth: {
        "3": "3px",
      },
      boxShadow: {
        hard: "6px 6px 0 #0b1a26",
        "hard-acid": "6px 6px 0 #0b1a26",
        "hard-cyan": "6px 6px 0 #0b1a26",
        "hard-white": "4px 4px 0 #0b1a26",
      },
    },
  },
  plugins: [],
};
