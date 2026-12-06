"use client";

import { useActionState, useState } from "react";
import { createArticle, createVideoNote, type FormState } from "@/app/actions";
import { buttonPrimary, input } from "./ui";

type Tab = "text" | "url" | "video";
const TABS: { id: Tab; label: string }[] = [
  { id: "text", label: "Paste text" },
  { id: "url", label: "Import URL" },
  { id: "video", label: "Video" },
];

export function NewArticleForm() {
  const [tab, setTab] = useState<Tab>("text");

  return (
    <div className="space-y-3">
      <div className="flex gap-1 rounded-lg bg-stone-100 p-1 text-sm dark:bg-stone-800">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`flex-1 rounded-md px-3 py-1.5 font-medium ${
              tab === t.id ? "bg-white shadow-sm dark:bg-stone-950" : "text-stone-500"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "video" ? <VideoForm /> : <TextForm tab={tab} />}
    </div>
  );
}

function TextForm({ tab }: { tab: "text" | "url" }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createArticle, {});
  return (
    <form action={action} className="space-y-3">
      <input name="title" placeholder="Title (optional)" className={input} />
      {tab === "text" ? (
        <textarea
          name="content"
          required
          rows={8}
          placeholder={"Paste a document, article or chapter (English, Vietnamese or Chinese).\nMarkdown headings (#, ##) are used for the preview step."}
          className={`${input} font-mono text-xs`}
        />
      ) : (
        <input name="url" type="url" required placeholder="https://…" className={input} />
      )}
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button type="submit" disabled={pending} className={`${buttonPrimary} w-full`}>
        {pending ? (tab === "url" ? "Importing…" : "Saving…") : "Add & start reading"}
      </button>
    </form>
  );
}

function VideoForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createVideoNote, {});
  const [mode, setMode] = useState<"file" | "transcript">("file");
  return (
    <form action={action} className="space-y-3">
      <p className="text-xs text-stone-500">
        Saved a talk on Facebook, YouTube or TikTok? Turn it into something you remember: recall it from memory,
        explain it in 60 seconds, then check yourself on the transcript.
      </p>
      <input name="sourceUrl" type="url" placeholder="Link to the video (optional, for your reference)" className={input} />
      <input name="title" placeholder="Title (optional)" className={input} />
      <div className="flex gap-4 text-sm">
        {(["file", "transcript"] as const).map((m) => (
          <label key={m} className="flex items-center gap-1.5">
            <input type="radio" checked={mode === m} onChange={() => setMode(m)} />
            {m === "file" ? "Upload video or audio" : "Paste transcript"}
          </label>
        ))}
      </div>
      {mode === "file" ? (
        <div className="space-y-1">
          <input
            name="media"
            type="file"
            required
            accept="video/*,audio/*"
            className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:text-sm file:font-medium dark:file:bg-stone-800"
          />
          <p className="text-xs text-stone-500">Up to 20 MB. Transcribed by your AI model, which must accept audio (Gemini does).</p>
        </div>
      ) : (
        <textarea
          name="content"
          required
          rows={8}
          placeholder="Paste the video's transcript or captions."
          className={`${input} font-mono text-xs`}
        />
      )}
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button type="submit" disabled={pending} className={`${buttonPrimary} w-full`}>
        {pending ? (mode === "file" ? "Transcribing… (up to a minute)" : "Saving…") : "Add & recall it"}
      </button>
    </form>
  );
}
