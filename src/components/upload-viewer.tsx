"use client";

import {
  ArrowDownUp,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";

import { DatasetChartBuilder } from "@/components/chart-builder";
import { DatasetStatsSection } from "@/components/dataset-stats";
import { UniqueValuesPanel } from "@/components/unique-values";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { API_URL, fetcher } from "@/lib/api";
import type {
  CellValue,
  DatasetRowsResponse,
  UploadDetail,
  UploadStatus,
} from "@/lib/types";

type BadgeVariant =
  | "success"
  | "secondary"
  | "warning"
  | "outline"
  | "destructive";

const STATUS_VARIANT: Record<UploadStatus, BadgeVariant> = {
  pending: "outline",
  queued: "secondary",
  processing: "warning",
  ready: "success",
  failed: "destructive",
};

interface Filters {
  search: string;
  sort: string;
  order: "asc" | "desc";
  rangeColumn: string;
  min: string;
  max: string;
  limit: number;
  offset: number;
}

interface FilterRow {
  id: number;
  column: string;
  value: string;
}

const INITIAL_FILTERS: Filters = {
  search: "",
  sort: "",
  order: "asc",
  rangeColumn: "",
  min: "",
  max: "",
  limit: 50,
  offset: 0,
};

const INITIAL_FILTER_ROWS: FilterRow[] = [{ id: 0, column: "", value: "" }];

export function UploadViewer({ uploadId }: { uploadId: string }) {
  const {
    data: upload,
    error: uploadError,
    isLoading: uploadLoading,
  } = useSWR<UploadDetail>(`${API_URL}/uploads/${uploadId}`, fetcher);

  const [datasetIndex, setDatasetIndex] = useState(0);
  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS);
  const [filterRows, setFilterRows] = useState<FilterRow[]>(INITIAL_FILTER_ROWS);
  const [searchInput, setSearchInput] = useState("");
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextFilterId = useRef(1);
  const [filterStats, setFilterStats] = useState<{
    url: string;
    label: string;
    requestedAt: number;
    filterQuery: string;
  } | null>(null);
  const [uniqueColumn, setUniqueColumn] = useState("");
  const [uniqueRequest, setUniqueRequest] = useState<{
    url: string;
    columnName: string;
    requestedAt: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, []);

  const dataset = upload?.datasets[datasetIndex];

  const activeFilters = useMemo(
    () =>
      filterRows
        .filter((row) => row.column && row.value !== "")
        .map((row) => ({ column: row.column, value: row.value })),
    [filterRows],
  );

  const filterQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (filters.search) params.set("search", filters.search);
    if (activeFilters.length > 0) {
      params.set("filters", JSON.stringify(activeFilters));
    }
    if (filters.rangeColumn) {
      params.set(
        "ranges",
        JSON.stringify([
          {
            column: filters.rangeColumn,
            ...(filters.min !== "" ? { min: Number(filters.min) } : {}),
            ...(filters.max !== "" ? { max: Number(filters.max) } : {}),
          },
        ]),
      );
    }
    return params.toString();
  }, [filters, activeFilters]);

  const filteredStatsUrl = useMemo(() => {
    if (!dataset) return null;
    return `${API_URL}/datasets/${dataset.id}/stats${filterQuery ? `?${filterQuery}` : ""}`;
  }, [dataset, filterQuery]);

  const rowsUrl = useMemo(() => {
    if (!dataset) return null;
    const params = new URLSearchParams({
      limit: String(filters.limit),
      offset: String(filters.offset),
      order: filters.order,
    });
    if (filters.search) params.set("search", filters.search);
    if (filters.sort) params.set("sort", filters.sort);
    if (activeFilters.length > 0) {
      params.set("filters", JSON.stringify(activeFilters));
    }
    if (filters.rangeColumn) {
      params.set(
        "ranges",
        JSON.stringify([
          {
            column: filters.rangeColumn,
            ...(filters.min !== "" ? { min: Number(filters.min) } : {}),
            ...(filters.max !== "" ? { max: Number(filters.max) } : {}),
          },
        ]),
      );
    }
    return `${API_URL}/datasets/${dataset.id}/rows?${params.toString()}`;
  }, [dataset, filters, activeFilters]);

  const {
    data: rowsData,
    error: rowsError,
    isLoading: rowsLoading,
    isValidating,
  } = useSWR<DatasetRowsResponse>(rowsUrl, fetcher, {
    keepPreviousData: true,
  });

  function applyFilter(patch: Partial<Filters>) {
    setFilters((current) => ({ ...current, ...patch, offset: 0 }));
  }

  function handleSearchChange(value: string) {
    setSearchInput(value);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      setFilters((current) => ({ ...current, search: value, offset: 0 }));
    }, 300);
  }

  function updateFilterRow(id: number, patch: Partial<FilterRow>) {
    setFilterRows((rows) =>
      rows.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
    setFilters((current) => ({ ...current, offset: 0 }));
  }

  function addFilterRow() {
    const id = nextFilterId.current;
    nextFilterId.current += 1;
    setFilterRows((rows) => [...rows, { id, column: "", value: "" }]);
  }

  function removeFilterRow(id: number) {
    setFilterRows((rows) => rows.filter((row) => row.id !== id));
    setFilters((current) => ({ ...current, offset: 0 }));
  }

  function requestFilteredStats() {
    if (!filteredStatsUrl) return;
    const available = rowsData?.columns ?? dataset?.columns ?? [];
    const nameOf = (slug: string) =>
      available.find((column) => column.slug === slug)?.name ?? slug;
    const typeOf = (slug: string) =>
      available.find((column) => column.slug === slug)?.inferredType;
    const parts: string[] = [];
    if (filters.search) {
      parts.push(`search "${filters.search}"`);
    }
    for (const filter of activeFilters) {
      parts.push(
        `${nameOf(filter.column)} ${typeOf(filter.column) === "number" ? "=" : "contains"} "${filter.value}"`,
      );
    }
    if (filters.rangeColumn) {
      parts.push(
        `${nameOf(filters.rangeColumn)} ${filters.min || "−∞"} – ${filters.max || "∞"}`,
      );
    }
    setFilterStats({
      url: filteredStatsUrl,
      label: parts.join(" · "),
      requestedAt: Date.now(),
      filterQuery,
    });
  }

  function showUniqueValues() {
    if (!dataset || !uniqueColumn) return;
    const params = new URLSearchParams(filterQuery);
    params.set("column", uniqueColumn);
    params.set("limit", "200");
    setUniqueRequest({
      url: `${API_URL}/datasets/${dataset.id}/unique?${params.toString()}`,
      columnName:
        (rowsData?.columns ?? dataset.columns).find(
          (column) => column.slug === uniqueColumn,
        )?.name ?? uniqueColumn,
      requestedAt: Date.now(),
    });
  }

  function resetFilters() {
    setFilters(INITIAL_FILTERS);
    setFilterRows(INITIAL_FILTER_ROWS);
    nextFilterId.current = 1;
    setSearchInput("");
    setFilterStats(null);
    setUniqueColumn("");
    setUniqueRequest(null);
  }

  function selectDataset(index: number) {
    setDatasetIndex(index);
    resetFilters();
  }

  if (uploadLoading) {
    return (
      <div className="flex items-center gap-2 py-16 text-sm text-forest">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading upload...
      </div>
    );
  }

  if (uploadError) {
    return (
      <div className="w-full max-w-3xl py-6">
        <Card className="border-red-100">
          <CardContent className="space-y-3 p-6">
            <p className="text-sm text-danger">{uploadError.message}</p>
            <Link
              href="/"
              className="text-sm font-medium text-forest hover:underline"
            >
              Back to uploads
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!upload) return null;

  const columns = rowsData?.columns ?? dataset?.columns ?? [];
  const numericColumns = columns.filter(
    (column) => column.inferredType === "number",
  );
  const total = rowsData?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / filters.limit));
  const page = Math.floor(filters.offset / filters.limit) + 1;
  const from = total === 0 ? 0 : filters.offset + 1;
  const to = filters.offset + (rowsData?.rows.length ?? 0);
  const canAddFilter = filterRows.some((row) => row.column !== "");
  const hasStatsCriteria = Boolean(
    filters.search || activeFilters.length > 0 || filters.rangeColumn,
  );
  const hasFilters = Boolean(
    filters.search ||
      filters.sort ||
      filters.rangeColumn ||
      filterRows.some((row) => row.column && row.value !== ""),
  );
  const activeFilterCount =
    activeFilters.length +
    (filters.search ? 1 : 0) +
    (filters.rangeColumn ? 1 : 0);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/"
            className="text-xs font-medium text-forest hover:underline"
          >
            ← All uploads
          </Link>
          <h1 className="break-all text-2xl font-semibold tracking-tight text-ink">
            {upload.filename}
          </h1>
          <p className="text-xs text-muted">
            {new Date(upload.createdAt).toLocaleString()} ·{" "}
            {upload.id.slice(0, 8)}
            {upload.sheetCount !== null
              ? ` · ${upload.sheetCount} sheet${upload.sheetCount === 1 ? "" : "s"}, ${upload.rowCount ?? 0} rows`
              : ""}
          </p>
          {upload.error && (
            <p className="text-xs text-danger">{upload.error}</p>
          )}
        </div>
        <Badge variant={STATUS_VARIANT[upload.status]}>{upload.status}</Badge>
      </header>

      {upload.datasets.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {upload.datasets.map((item, index) => (
            <Button
              key={item.id}
              variant={index === datasetIndex ? "default" : "outline"}
              size="sm"
              onClick={() => selectDataset(index)}
            >
              {item.sheetName}
              <span className="text-xs opacity-70">{item.rowCount}</span>
            </Button>
          ))}
        </div>
      )}

      {upload.datasets.length === 0 ? (
        <Card>
          <CardContent className="space-y-2 p-8 text-center">
            {upload.status === "failed" ? (
              <p className="text-sm text-danger">
                Extraction failed. See the error above.
              </p>
            ) : (
              <>
                <Loader2 className="mx-auto h-5 w-5 animate-spin text-forest" />
                <p className="text-sm text-muted">
                  Waiting for the worker to extract this file...
                </p>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          {dataset && (
            <DatasetStatsSection
              url={`${API_URL}/datasets/${dataset.id}/stats`}
            />
          )}

          <Card>
            <CardContent className="space-y-4 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-ink">
                    Filters
                  </h2>
                  <p className="text-xs text-muted">
                    Narrow the rows, then profile or chart them.
                  </p>
                </div>
                <Badge variant={activeFilterCount > 0 ? "success" : "secondary"}>
                  {activeFilterCount} active
                </Badge>
              </div>

              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1 lg:col-span-2">
                  <Label htmlFor="search">Search all columns</Label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-forest" />
                    <Input
                      id="search"
                      value={searchInput}
                      onChange={(event) =>
                        handleSearchChange(event.target.value)
                      }
                      placeholder="Type to search..."
                      className="pl-8"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="sort">Sort by</Label>
                  <Select
                    id="sort"
                    value={filters.sort}
                    onChange={(event) =>
                      applyFilter({ sort: event.target.value })
                    }
                  >
                    <option value="">Row order</option>
                    {columns.map((column) => (
                      <option key={column.slug} value={column.slug}>
                        {column.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="order">Direction</Label>
                  <Select
                    id="order"
                    value={filters.order}
                    onChange={(event) =>
                      applyFilter({
                        order: event.target.value as Filters["order"],
                      })
                    }
                  >
                    <option value="asc">Ascending</option>
                    <option value="desc">Descending</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-line bg-brand-soft/40 p-3">
                <div className="flex items-center justify-between">
                  <Label>Column filters</Label>
                  {canAddFilter && (
                    <Button variant="outline" size="sm" onClick={addFilterRow}>
                      <Plus className="h-3.5 w-3.5" />
                      Add more filter
                    </Button>
                  )}
                </div>

                <div className="space-y-2">
                  {filterRows.map((row, index) => (
                    <div key={row.id} className="space-y-1">
                      {index > 0 && (
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-forest/80">
                          AND
                        </p>
                      )}
                      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                        <Select
                          value={row.column}
                          aria-label="Filter column"
                          onChange={(event) =>
                            updateFilterRow(row.id, {
                              column: event.target.value,
                              value: "",
                            })
                          }
                        >
                          <option value="">Select column</option>
                          {columns.map((column) => (
                            <option key={column.slug} value={column.slug}>
                              {column.name}
                            </option>
                          ))}
                        </Select>
                        <Input
                          value={row.value}
                          disabled={!row.column}
                          aria-label="Filter value"
                          onChange={(event) =>
                            updateFilterRow(row.id, {
                              value: event.target.value,
                            })
                          }
                          placeholder={
                            row.column
                              ? "Contains (exact for numbers)"
                              : "Pick a column first"
                          }
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Remove filter"
                          disabled={filterRows.length <= 1}
                          onClick={() => removeFilterRow(row.id)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="range-column">Range column</Label>
                  <Select
                    id="range-column"
                    value={filters.rangeColumn}
                    onChange={(event) =>
                      applyFilter({
                        rangeColumn: event.target.value,
                        min: "",
                        max: "",
                      })
                    }
                  >
                    <option value="">None</option>
                    {numericColumns.map((column) => (
                      <option key={column.slug} value={column.slug}>
                        {column.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="min">Min</Label>
                  <Input
                    id="min"
                    type="number"
                    value={filters.min}
                    disabled={!filters.rangeColumn}
                    onChange={(event) =>
                      applyFilter({ min: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="max">Max</Label>
                  <Input
                    id="max"
                    type="number"
                    value={filters.max}
                    disabled={!filters.rangeColumn}
                    onChange={(event) =>
                      applyFilter({ max: event.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-line bg-brand-soft/40 p-3">
                <Label htmlFor="unique-column">Unique values</Label>
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <Select
                    id="unique-column"
                    value={uniqueColumn}
                    onChange={(event) => {
                      setUniqueColumn(event.target.value);
                      setUniqueRequest(null);
                    }}
                  >
                    <option value="">Select column</option>
                    {columns.map((column) => (
                      <option key={column.slug} value={column.slug}>
                        {column.name}
                      </option>
                    ))}
                  </Select>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={showUniqueValues}
                    disabled={!uniqueColumn}
                  >
                    Show unique
                  </Button>
                </div>
                <p className="text-[11px] text-muted">
                  Each distinct value and how many rows have it, using the
                  filters above.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                <div className="flex items-center gap-2">
                  <ArrowDownUp className="h-4 w-4 text-forest" />
                  <Label htmlFor="limit">Rows per page</Label>
                  <Select
                    id="limit"
                    value={filters.limit}
                    className="w-20"
                    onChange={(event) =>
                      applyFilter({ limit: Number(event.target.value) })
                    }
                  >
                    {[25, 50, 100, 200].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </Select>
                  {isValidating && (
                    <span className="flex items-center gap-1 text-xs text-forest">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      updating
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={requestFilteredStats}
                    disabled={!filteredStatsUrl}
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    {hasStatsCriteria
                      ? "Get stats for filter"
                      : "Get stats & charts"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={resetFilters}
                    disabled={!hasFilters && filters.limit === 50}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {uniqueRequest && (
            <UniqueValuesPanel
              url={uniqueRequest.url}
              columnName={uniqueRequest.columnName}
              requestedAt={uniqueRequest.requestedAt}
              onClose={() => setUniqueRequest(null)}
            />
          )}

          {filterStats && (
            <section className="space-y-4 rounded-2xl border border-line bg-brand-soft/30 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-xs text-muted">
                  Snapshot requested at{" "}
                  {new Date(filterStats.requestedAt).toLocaleTimeString()}
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFilterStats(null)}
                >
                  <X className="h-3.5 w-3.5" />
                  Close
                </Button>
              </div>
              <DatasetStatsSection
                url={filterStats.url}
                title={filterStats.label ? "Filtered stats" : "Stats & charts"}
                description={filterStats.label || "Whole dataset"}
                requestId={filterStats.requestedAt}
              />
              {dataset && (
                <DatasetChartBuilder
                  key={`${dataset.id}-${filterStats.requestedAt}`}
                  datasetId={dataset.id}
                  columns={columns}
                  filterQuery={filterStats.filterQuery}
                />
              )}
            </section>
          )}

          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-ink">
                Data rows
              </h2>
              <p className="text-xs text-muted">
                {dataset?.sheetName} · page {page} of {pages}
              </p>
            </div>
            <span className="rounded-full bg-brand-soft px-3 py-1 text-[11px] font-bold text-forest">
              {new Intl.NumberFormat().format(total)} matching
            </span>
          </div>

          {rowsError ? (
            <Card className="border-red-100">
              <CardContent className="p-6 text-sm text-danger">
                {rowsError.message}
              </CardContent>
            </Card>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line bg-white">
              <div className="max-h-[62vh] overflow-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-surface backdrop-blur">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-16 text-right">#</TableHead>
                      {columns.map((column) => (
                        <TableHead key={column.slug}>
                          <span className="inline-flex items-center gap-2">
                            {column.name}
                            <span className="rounded bg-white px-1 py-0.5 text-[10px] font-normal normal-case text-forest">
                              {column.inferredType}
                            </span>
                          </span>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rowsLoading && !rowsData ? (
                      <TableRow>
                        <TableCell
                          colSpan={columns.length + 1}
                          className="py-10 text-center text-sm text-forest"
                        >
                          Loading rows...
                        </TableCell>
                      </TableRow>
                    ) : rowsData && rowsData.rows.length > 0 ? (
                      rowsData.rows.map((row) => (
                        <TableRow key={row.rowIndex}>
                          <TableCell className="text-right text-xs text-muted/70">
                            {row.rowIndex + 1}
                          </TableCell>
                          {columns.map((column) => (
                            <TableCell key={column.slug}>
                              {renderValue(row.data[column.slug])}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell
                          colSpan={columns.length + 1}
                          className="py-10 text-center text-sm text-muted"
                        >
                          No rows match the current filters.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
                <p className="text-xs text-muted">
                  Showing {from}-{to} of {total}
                  {dataset && total !== dataset.rowCount
                    ? ` (${dataset.rowCount} in dataset)`
                    : ""}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={filters.offset === 0}
                    onClick={() =>
                      setFilters((current) => ({
                        ...current,
                        offset: Math.max(0, current.offset - current.limit),
                      }))
                    }
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev
                  </Button>
                  <span className="text-xs text-muted">
                    Page {page} of {pages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= pages}
                    onClick={() =>
                      setFilters((current) => ({
                        ...current,
                        offset: current.offset + current.limit,
                      }))
                    }
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}

        </>
      )}
    </div>
  );
}

function renderValue(value: CellValue) {
  if (value === null) {
    return <span className="text-muted/40">—</span>;
  }
  if (typeof value === "boolean") {
    return (
      <Badge variant={value ? "success" : "outline"}>
        {value ? "true" : "false"}
      </Badge>
    );
  }
  const text = String(value);
  return (
    <span className="block max-w-[22rem] truncate" title={text}>
      {text}
    </span>
  );
}
