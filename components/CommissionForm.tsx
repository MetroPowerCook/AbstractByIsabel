"use client";

import { useState } from "react";

export function CommissionForm({ reference }: { reference?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch("/api/commission", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) setState("done");
    else {
      setState("error");
      setError(json.error || "Something went wrong. Please try again.");
    }
  }

  if (state === "done") {
    return (
      <div className="stack" style={{ gap: 12 }} role="status">
        <h2 className="h3">Thank you — your message is on its way.</h2>
        <p className="body">You&apos;ll get a confirmation email now and a personal reply soon.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="stack" style={{ gap: 18 }}>
      <div className="form-row">
        <div className="field">
          <label htmlFor="c-name" className="label">Your name</label>
          <input id="c-name" name="name" required className="input" autoComplete="name" />
        </div>
        <div className="field">
          <label htmlFor="c-email" className="label">Email</label>
          <input id="c-email" name="email" type="email" required className="input" autoComplete="email" />
        </div>
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="c-size" className="label">Size you have in mind</label>
          <input id="c-size" name="size" className="input" placeholder="e.g. 36 × 48 in" />
        </div>
        <div className="field">
          <label htmlFor="c-budget" className="label">Budget</label>
          <input id="c-budget" name="budget" className="input" inputMode="decimal" maxLength={60} placeholder="e.g. $250" />
        </div>
        <div className="field">
          <label htmlFor="c-timeline" className="label">Timeline</label>
          <select id="c-timeline" name="timeline" className="select" defaultValue="">
            <option value="">Flexible</option>
            <option>Within 1 month</option>
            <option>1–3 months</option>
            <option>3+ months</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="c-message" className="label">Tell her about it</label>
        <textarea
          id="c-message"
          name="message"
          required
          rows={6}
          className="textarea"
          defaultValue={reference ? `I'm interested in "${reference}". ` : ""}
          placeholder="The room, colors you love, where it will hang…"
        />
      </div>
      {/* Honeypot — real people never see or fill this */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px" }} />
      <button type="submit" className="btn btn-primary btn-lg" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Send"}
      </button>
      {state === "error" && <p role="alert" className="notice notice-err" style={{ margin: 0 }}>{error}</p>}
    </form>
  );
}
