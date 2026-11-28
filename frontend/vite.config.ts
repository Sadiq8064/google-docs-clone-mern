import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite is the tool that runs our React app while we develop, and bundles it
// into plain HTML/CSS/JS when we build. The React plugin is all we need.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
});
