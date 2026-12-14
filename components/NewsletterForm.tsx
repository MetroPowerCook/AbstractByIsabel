"use client";

import { useState } from "react";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const res = await fetch("/api/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      setState("done");
      setMsg("You're on the list. Watch your inbox for new work.");
      setEmail("");
    } else {
      setState("error");
      setMsg(json.error || "Something went wrong. Please try again.");
    }
  }

  return (
    <form onSubmit={submit} className="row" style={{ gap: 12, justifyContent: "center", width: "100%", maxWidth: 520, marginTop: 8 }}>
      <label htmlFor="nl-email" className="sr-only">
        Email address
      </label>
      <input
        id="nl-email"
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        className="input input-pill"
        style={{ flex: "1 1 260px", width: "auto" }}
      />
      <button type="submit" className="btn btn-primary" disabled={state === "sending"}>
        {state === "sending" ? "Joining…" : "Join the list"}
      </button>
      {msg && (
        <p role="status" className={`notice ${state === "error" ? "notice-err" : "notice-ok"}`} style={{ width: "100%", margin: 0 }}>
          {msg}
        </p>
      )}
    </form>
  );
}
