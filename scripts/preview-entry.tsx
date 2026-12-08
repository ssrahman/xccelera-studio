/*
 * Entry for the single-file hosted preview. The Next.js app renders the same <App/> from
 * app/page.tsx; this entry mounts it without a server.
 */
import { createRoot } from "react-dom/client";
import { App } from "@/App";

createRoot(document.getElementById("root")!).render(<App />);
