"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import useSWR from "swr";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fetcher } from "@/lib/api";
import type { ColumnStats, DatasetStats } from "@/lib/types";

interface DatasetStatsSectionProps {
  url: string;
  title?: string;
  description?: string;
  requestId?: number;
}

export function DatasetStatsSection({
  url,
  title = "Stats",
  description = "Whole dataset, ignoring the filters below.",
  requestId,
}: DatasetStatsSectionProps) {
  const key = useMemo(() => {
    if (!url) {
      return null;
    }
    if (requestId === undefined) {
      return url;
    }
    return `${url}${url.includes("?") ? "&" : "?"}_refresh=${requestId}`;
  }, [url, requestId]);

  const { data, error, isLoading } = useSWR<DatasetStats>(key, fetcher);

  const chartData = useMemo(() => {
    if (!data) {
      return [];
    }
    return [...data.numericColumns]
      .filter((column) => column.min !== null && column.max !== null)
      .map((column) => {
        const min = Number(column.min);
        const max = Number(column.max);
        return {
          name: column.name,
          min,
          avg: column.avg === null ? null : Number(column.avg),
          max,
          range: Math.abs(max - min),
        };
      })
      .sort((left, right) => right.range - left.range)
      .slice(0, 10);
  }, [data]);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-forest">
          Computing dataset statistics...
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="border-red-100">
        <CardContent className="p-6 text-sm text-danger">
          {error?.message ?? "Could not load statistics"}
        </CardContent>
      </Card>
    );
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-medium text-ink">{title}</h2>
        <p className="text-xs text-muted">{description}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          highlight
          label="Rows"
          value={formatNumber(data.rowCount)}
          hint="rows in scope"
        />
        <StatCard
          label="Columns"
          value={formatNumber(data.columnCount)}
          hint="discovered columns"
        />
        <StatCard
          label="Numeric columns"
          value={formatNumber(data.numericColumns.length)}
          hint="charts available"
        />
        <StatCard
          label="Sheet"
          value={data.dataset.sheetName}
          hint={`#${data.dataset.sheetIndex + 1}`}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Numeric ranges</CardTitle>
          <CardDescription>
            Lowest, mean and highest value for the 10 widest numeric columns.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {chartData.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              This dataset has no numeric columns to chart.
            </p>
          ) : (
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 8, left: 0, bottom: 64 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#e7e7df"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    angle={-35}
                    textAnchor="end"
                    height={70}
                    tick={{ fontSize: 10, fill: "#74746c" }}
                  />
                  <YAxis
                    width={64}
                    tick={{ fontSize: 10, fill: "#74746c" }}
                    tickFormatter={(value: number) => formatNumber(value)}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid #e7e7df",
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="min" name="Min" fill="#e0e0d8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="avg" name="Avg" fill="#b8f24b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="max" name="Max" fill="#1f5b3a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Column stats</CardTitle>
          <CardDescription>
            Mean, mode, sum, range, nulls and unique counts per column.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="max-h-[50vh] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-surface backdrop-blur">
                <TableRow className="hover:bg-transparent">
                  <TableHead>Column</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Non-null</TableHead>
                  <TableHead className="text-right">Nulls</TableHead>
                  <TableHead className="text-right">Unique</TableHead>
                  <TableHead>Min</TableHead>
                  <TableHead>Max</TableHead>
                  <TableHead>Mean</TableHead>
                  <TableHead>Sum</TableHead>
                  <TableHead>Mode</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.columns.map((column) => (
                  <TableRow key={column.slug}>
                    <TableCell>
                      <span className="block max-w-[16rem] truncate font-medium text-ink">
                        {column.name}
                      </span>
                      <span className="font-mono text-[10px] text-muted/70">
                        {column.slug}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={typeVariant(column.inferredType)}>
                        {column.inferredType}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {formatNumber(column.nonNull)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatNumber(column.nulls)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatNumber(column.unique)}
                    </TableCell>
                    <TableCell>{formatStat(column.min)}</TableCell>
                    <TableCell>{formatStat(column.max)}</TableCell>
                    <TableCell>
                      {column.inferredType === "number"
                        ? formatStat(column.avg)
                        : "—"}
                    </TableCell>
                    <TableCell>
                      {column.inferredType === "number"
                        ? formatStat(column.sum)
                        : "—"}
                    </TableCell>
                    <TableCell>{formatStat(column.mode)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

function StatCard({
  label,
  value,
  hint,
  highlight = false,
}: {
  label: string;
  value: string;
  hint: string;
  highlight?: boolean;
}) {
  return (
    <Card
      className={
        highlight ? "border-transparent bg-brand text-ink" : undefined
      }
    >
      <CardContent className="p-4">
        <p
          className={`text-[10px] font-bold uppercase tracking-[0.08em] ${
            highlight ? "text-ink/60" : "text-muted"
          }`}
        >
          {label}
        </p>
        <p className="mt-1 truncate text-2xl font-semibold tracking-tight text-ink">
          {value}
        </p>
        <p className={`text-xs ${highlight ? "text-ink/55" : "text-muted"}`}>
          {hint}
        </p>
      </CardContent>
    </Card>
  );
}

function typeVariant(type: ColumnStats["inferredType"]) {
  switch (type) {
    case "number":
      return "success" as const;
    case "boolean":
      return "secondary" as const;
    case "date":
      return "warning" as const;
    default:
      return "outline" as const;
  }
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
  }).format(value);
}

function formatStat(value: number | string | null): string {
  if (value === null) {
    return "—";
  }
  return typeof value === "number" ? formatNumber(value) : value;
}
