"use client";

import {
  CheckCircle2,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  RefreshCw,
  Sparkles,
  Table2,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { API_URL, formatBytes, readError } from "@/lib/api";
import type { CreateUploadResponse, UploadView } from "@/lib/types";

const PAGE_LIMIT = 100;

type StatusVariant = "success" | "default" | "warning" | "outline" | "destructive";

const STATUS_VARIANT: Record<UploadView["status"], StatusVariant> = {
  pending: "outline",
  queued: "default",
  processing: "warning",
  ready: "success",
  failed: "destructive",
};

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [uploads, setUploads] = useState<UploadView[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const addLog = useCallback((line: string) => {
    setLog((current) => [...current, line]);
  }, []);

  const loadUploads = useCallback(async () => {
    const response = await fetch(`${API_URL}/uploads?limit=${PAGE_LIMIT}`).catch(
      () => null,
    );
    if (!response?.ok) return;
    const data = (await response.json()) as UploadView[];
    setUploads(data);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/uploads?limit=${PAGE_LIMIT}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: UploadView[] | null) => {
        if (!cancelled && data) {
          setUploads(data);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleUpload() {
    if (!file || busy) return;
    setBusy(true);
    setError(null);
    setLog([]);
    setActiveId(null);

    try {
      setPhase("Requesting an upload URL...");
      const createResponse = await fetch(`${API_URL}/uploads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: file.name, size: file.size }),
      });
      if (!createResponse.ok) {
        throw new Error(await readError(createResponse));
      }
      const created = (await createResponse.json()) as CreateUploadResponse;
      setActiveId(created.id);
      addLog(`Validated ${file.name} (${formatBytes(file.size)})`);
      addLog(
        `Upload ${created.id.slice(0, 8)} created, URL expires ${new Date(created.expiresAt).toLocaleTimeString()}`,
      );

      setPhase("Uploading directly to S3...");
      const putResponse = await fetch(created.url, {
        method: created.method,
        headers: created.headers,
        body: file,
      });
      if (!putResponse.ok) {
        throw new Error(
          `S3 rejected the upload (${putResponse.status} ${putResponse.statusText})`,
        );
      }
      addLog("File stored in S3");

      setPhase("Verifying the object and publishing the job...");
      const completeResponse = await fetch(
        `${API_URL}/uploads/${created.id}/complete`,
        { method: "POST" },
      );
      if (!completeResponse.ok) {
        throw new Error(await readError(completeResponse));
      }
      const completed = (await completeResponse.json()) as UploadView;
      addLog(`Status is now "${completed.status}"`);
      addLog("Extraction job published to SQS");
      setPhase(
        completed.status === "queued"
          ? "Queued. The worker will pick it up shortly."
          : `Server reports "${completed.status}".`,
      );

      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      await loadUploads();
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "Upload failed",
      );
      setPhase("");
    } finally {
      setBusy(false);
    }
  }

  const ready = uploads.filter((upload) => upload.status === "ready").length;
  const inProgress = uploads.filter(
    (upload) =>
      upload.status === "pending" ||
      upload.status === "queued" ||
      upload.status === "processing",
  ).length;
  const totalRows = uploads.reduce(
    (sum, upload) => sum + (upload.rowCount ?? 0),
    0,
  );

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-ink">
              <Sparkles className="h-3 w-3" />
              Spreadsheet workspace
            </span>
            <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Hello, explorer.
            </h1>
            <p className="max-w-xl text-sm text-muted">
              Upload an .xlsx or .csv, then browse, filter, chart and profile
              every column.
            </p>
          </div>
          <p className="text-xs text-muted">
            API <span className="font-mono text-ink/70">{API_URL}</span>
          </p>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi
            highlight
            icon={<FileSpreadsheet className="h-4 w-4" />}
            label="Documents"
            value={String(uploads.length)}
            hint="uploaded files"
          />
          <Kpi
            icon={<CheckCircle2 className="h-4 w-4" />}
            label="Ready"
            value={String(ready)}
            hint="extracted datasets"
          />
          <Kpi
            icon={<Table2 className="h-4 w-4" />}
            label="Rows"
            value={new Intl.NumberFormat().format(totalRows)}
            hint="across all datasets"
          />
          <Kpi
            icon={<Clock className="h-4 w-4" />}
            label="In progress"
            value={String(inProgress)}
            hint="waiting on the worker"
          />
        </section>

        <section className="rounded-[24px] border border-line bg-card p-5 shadow-[0_1px_2px_rgba(23,23,19,0.04)]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-ink">
                New upload
              </h2>
              <p className="text-sm text-muted">
                Validated by the API, uploaded straight to S3, then queued for
                extraction.
              </p>
            </div>
            <Badge variant="secondary">.xlsx / .csv</Badge>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            <label
              htmlFor="file"
              className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[20px] border border-dashed border-line bg-surface px-6 py-10 text-center transition-colors hover:border-brand-strong hover:bg-brand-soft/40"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-ink">
                <UploadCloud className="h-5 w-5" />
              </span>
              <span className="text-sm font-semibold text-ink">
                {file ? file.name : "Choose an .xlsx or .csv file"}
              </span>
              <span className="text-xs text-muted">
                {file
                  ? `${formatBytes(file.size)} selected`
                  : "Click to browse"}
              </span>
              <input
                ref={inputRef}
                id="file"
                type="file"
                accept=".xlsx,.csv"
                className="sr-only"
                disabled={busy}
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null);
                  setError(null);
                  setPhase("");
                  setLog([]);
                }}
              />
            </label>

            <Button
              onClick={handleUpload}
              disabled={!file || busy}
              className="w-full"
            >
              {busy ? "Working..." : "Upload and queue"}
            </Button>

            {phase && (
              <p className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink/80">
                {phase}
              </p>
            )}

            {error && (
              <p className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-danger">
                {error}
              </p>
            )}

            {log.length > 0 && (
              <ol className="space-y-1 rounded-2xl border border-line bg-surface p-4 font-mono text-xs text-muted">
                {log.map((line, index) => (
                  <li key={index}>
                    <span className="mr-2 text-brand-strong">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {line}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-baseline gap-2">
              <h2 className="text-lg font-semibold tracking-tight text-ink">
                All uploads
              </h2>
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-forest">
                {uploads.length}
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadUploads()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>

          {uploads.length === 0 ? (
            <p className="rounded-[22px] border border-dashed border-line bg-surface px-4 py-8 text-center text-sm text-muted">
              No uploads yet.
            </p>
          ) : (
            <div className="overflow-hidden rounded-[22px] border border-line bg-card">
              <ul className="divide-y divide-line/70">
                {uploads.map((upload) => (
                  <li key={upload.id}>
                    <Link
                      href={`/uploads/${upload.id}`}
                      className={`flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-brand-soft/40 ${
                        upload.id === activeId ? "bg-brand-soft/50" : ""
                      }`}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-forest">
                        <FileSpreadsheet className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">
                          {upload.filename}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {new Date(upload.createdAt).toLocaleString()} ·{" "}
                          {upload.id.slice(0, 8)}
                          {upload.sheetCount !== null
                            ? ` · ${upload.sheetCount} sheets, ${new Intl.NumberFormat().format(upload.rowCount ?? 0)} rows`
                            : ""}
                        </p>
                        {upload.error && (
                          <p className="text-xs text-danger">{upload.error}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={STATUS_VARIANT[upload.status]}>
                          {upload.status}
                        </Badge>
                        <ChevronRight className="h-4 w-4 text-muted/60" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

function Kpi({
  icon,
  label,
  value,
  hint,
  highlight = false,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-[22px] border p-4 ${
        highlight
          ? "border-transparent bg-brand text-ink"
          : "border-line bg-card"
      }`}
    >
      <div className="flex items-center justify-between">
        <p
          className={`text-[10px] font-bold uppercase tracking-[0.08em] ${
            highlight ? "text-ink/60" : "text-muted"
          }`}
        >
          {label}
        </p>
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-full ${
            highlight ? "bg-ink text-brand" : "bg-surface text-forest"
          }`}
        >
          {icon}
        </span>
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      <p className={`text-xs ${highlight ? "text-ink/55" : "text-muted"}`}>
        {hint}
      </p>
    </div>
  );
}
