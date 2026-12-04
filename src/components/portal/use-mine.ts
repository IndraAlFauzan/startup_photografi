"use client";
import { useDB, now } from "@/data/store";
import { editorOf } from "@/domain/rules";
import type { Assignment, Booking } from "@/domain/types";
import * as React from "react";

export type MyJob = { b: Booking; a: Assignment; isPhotographer: boolean; isEditor: boolean };

/** Semua data milik freelancer yang sedang login — portal tidak pernah membaca data freelancer lain. */
export function useMine(fid: string) {
  const { db, ix } = useDB();
  return React.useMemo(() => {
    const t = now();
    const mine = ix.assignmentsByFreelancer.get(fid) ?? [];
    const offers = mine.filter((a) => a.status === "offered" && Date.parse(a.respondBy) > t && !ix.booking.get(a.bookingId)!.exception).sort((a, b) => a.respondBy.localeCompare(b.respondBy));
    const jobs: MyJob[] = [];
    const seen = new Set<string>();
    for (const a of mine) {
      if (a.status !== "accepted" || seen.has(a.bookingId)) continue;
      seen.add(a.bookingId);
      const b = ix.booking.get(a.bookingId)!;
      const ed = editorOf(ix, b.id);
      jobs.push({ b, a, isPhotographer: mine.some((x) => x.bookingId === b.id && x.role === "photographer" && x.status === "accepted"), isEditor: ed?.freelancerId === fid });
    }
    // Pekerjaan editing yang dialihkan ke freelancer ini (tanpa jadi fotografer)
    jobs.sort((x, y) => x.b.start.localeCompare(y.b.start));
    const upcoming = jobs.filter((j) => !j.b.exception && j.isPhotographer && (j.b.status === "scheduled" || j.b.status === "in_session"));
    const editing = jobs.filter((j) => !j.b.exception && j.isEditor && ["session_done", "editing_queue", "editing"].includes(j.b.status));
    const doneEditing = jobs.filter((j) => !j.b.exception && j.isEditor && j.b.status === "editing_done");
    const history = jobs.filter((j) => j.b.exception || j.b.status === "delivered" || (!j.isEditor && !["scheduled", "in_session"].includes(j.b.status)));
    const earnings = db.earnings.filter((e) => e.freelancerId === fid && (e.amount + e.adjustment !== 0 || e.status !== "pending"));
    const messages = db.messages.filter((m) => m.recipient === "freelancer" && m.recipientId === fid);
    const payouts = db.batches.flatMap((bt) => bt.items.filter((i) => i.freelancerId === fid).map((i) => ({ batch: bt, item: i })));
    const declined = mine.filter((a) => a.status === "declined");
    return { offers, jobs, upcoming, editing, doneEditing, history, earnings, messages, payouts, declined, t };
  }, [db, ix, fid]);
}
