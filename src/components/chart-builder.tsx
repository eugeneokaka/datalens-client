"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import useSWR from "swr";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { API_URL, fetcher } from "@/lib/api";
import type {
  ChartAggregate,
  ChartType,
  DatasetChartResponse,
  DatasetColumnView,
} from "@/lib/types";

const SERIES_COLORS = [
  "#1f5b3a",
  "#b8f24b",
  "#f5c451",
  "#6c8eef",
  "#f08a63",
  "#4fb3a9",
  "#c9a7f0",
  "#e86a8a",
  "#2f3e46",
  "#a3a380",
];

const PIE_COLORS = [
  "#b8f24b",
  "#1f5b3a",
  "#f5c451",
  "#f08a63",
  "#6c8eef",
  "#c9a7f0",
  "#4fb3a9",
  "#e86a8a",
  "#2f3e46",
  "#a3a380",
  "#f2b5d4",
  "#9bc1bc",
];

const AGGREGATE_LABELS: Record<ChartAggregate, string> = {
  sum: "Sum",
  avg: "Average",
  min: "Minimum",
  max: "Maximum",
  count: "Count rows",
};

const TYPE_LABELS: Record<ChartType, string> = {
  bar: "Bar",
  line: "Line",
  pie: "Pie",
};

interface ChartRequest {
  url: string;
  title: string;
  hasFilters: boolean;
}

export function DatasetChartBuilder({
  datasetId,
  columns,
  filterQuery,
}: {
  datasetId: string;
  columns: DatasetColumnView[];
  filterQuery: string;
}) {
  const numericColumns = useMemo(
    () => columns.filter((column) => column.inferredType === "number"),
    [columns],
  );

  const [x, setX] = useState("");
  const [selectedY, setSelectedY] = useState<string[]>([]);
  const [aggregate, setAggregate] = useState<ChartAggregate>("sum");
  const [chartType, setChartType] = useState<ChartType>("bar");
  const [scope, setScope] = useState<"whole" | "filtered">(
    filterQuery ? "filtered" : "whole",
  );
  const [request, setRequest] = useState<ChartRequest | null>(null);

  const effectiveFilterQuery = scope === "filtered" ? filterQuery : "";

  const { data, error, isLoading } = useSWR<DatasetChartResponse>(
    request?.url ?? null,
    fetcher,
    { keepPreviousData: true },
  );

  function toggleY(slug: string, checked: boolean) {
    setSelectedY((current) =>
      checked
        ? [...current, slug]
        : current.filter((item) => item !== slug),
    );
  }

  function generate() {
    if (!x || (aggregate !== "count" && selectedY.length === 0)) {
      return;
    }
    const params = new URLSearchParams(effectiveFilterQuery);
    params.set("x", x);
    if (aggregate !== "count") {
      params.set("y", selectedY.join(","));
    }
    params.set("aggregate", aggregate);
    params.set("order", chartType === "line" ? "label" : "value");
    params.set("limit", chartType === "pie" ? "12" : "50");

    setRequest({
      url: `${API_URL}/datasets/${datasetId}/chart?${params.toString()}`,
      title: `${TYPE_LABELS[chartType]} · ${AGGREGATE_LABELS[aggregate]}`,
      hasFilters: Boolean(effectiveFilterQuery),
    });
  }

  const canGenerate = Boolean(
    x && (aggregate === "count" || selectedY.length > 0),
  );

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Chart builder</CardTitle>
          <CardDescription>
            Pick an X column and one or more Y columns, then generate a chart
            from the filters above.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="chart-x">X axis</Label>
              <Select
                id="chart-x"
                value={x}
                onChange={(event) => setX(event.target.value)}
              >
                <option value="">Select column</option>
                {columns.map((column) => (
                  <option key={column.slug} value={column.slug}>
                    {column.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="chart-aggregate">Aggregate</Label>
              <Select
                id="chart-aggregate"
                value={aggregate}
                onChange={(event) =>
                  setAggregate(event.target.value as ChartAggregate)
                }
              >
                {(Object.keys(AGGREGATE_LABELS) as ChartAggregate[]).map(
                  (value) => (
                    <option key={value} value={value}>
                      {AGGREGATE_LABELS[value]}
                    </option>
                  ),
                )}
              </Select>
            </div>

            <div className="space-y-1">
              <Label>Chart type</Label>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(TYPE_LABELS) as ChartType[]).map((value) => (
                  <Button
                    key={value}
                    size="sm"
                    variant={chartType === value ? "default" : "outline"}
                    onClick={() => setChartType(value)}
                  >
                    {TYPE_LABELS[value]}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <Label>Data</Label>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant={scope === "whole" ? "default" : "outline"}
                  onClick={() => setScope("whole")}
                >
                  Whole dataset
                </Button>
                <Button
                  size="sm"
                  variant={scope === "filtered" ? "default" : "outline"}
                  onClick={() => setScope("filtered")}
                  disabled={!filterQuery}
                >
                  Filtered rows
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <Label>
              Y columns{" "}
              <span className="font-normal text-muted">
                {aggregate === "count"
                  ? "(not used when counting rows)"
                  : "(numeric, multiple allowed)"}
              </span>
            </Label>
            <div className="grid max-h-36 gap-0.5 overflow-auto rounded-xl border border-line bg-brand-soft/40 p-2 sm:grid-cols-2 lg:grid-cols-3">
              {numericColumns.length === 0 ? (
                <p className="p-1 text-xs text-muted">
                  No numeric columns in this dataset.
                </p>
              ) : (
                numericColumns.map((column) => {
                  const checked = selectedY.includes(column.slug);
                  const atLimit = selectedY.length >= 8 && !checked;
                  return (
                    <label
                      key={column.slug}
                      className={`flex items-center gap-2 rounded-lg px-1.5 py-1 text-xs ${
                        aggregate === "count"
                          ? "opacity-50"
                          : "hover:bg-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 accent-[#1f5b3a]"
                        checked={checked}
                        disabled={aggregate === "count" || atLimit}
                        onChange={(event) =>
                          toggleY(column.slug, event.target.checked)
                        }
                      />
                      <span className="truncate" title={column.name}>
                        {column.name}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
            {chartType === "pie" && selectedY.length > 1 && (
              <p className="text-[11px] text-amber-700">
                Pie charts use the first selected Y column.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <p className="text-xs text-muted">
              {scope === "filtered"
                ? "Uses the filtered rows captured in this section."
                : "Uses every row in the dataset, ignoring the filters."}
            </p>
            <Button onClick={generate} disabled={!canGenerate}>
              <Sparkles className="h-4 w-4" />
              Generate chart
            </Button>
          </div>
        </CardContent>
      </Card>

      {request && (
        <Card>
          <CardHeader>
            <CardTitle>{request.title}</CardTitle>
            <CardDescription>
              {request.hasFilters ? "Filtered rows" : "Whole dataset"}
              {data
                ? ` · ${data.groupCount} group${data.groupCount === 1 ? "" : "s"}${data.truncated ? `, showing first ${data.rows.length}` : ""}`
                : ""}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-forest">
                <Loader2 className="h-4 w-4 animate-spin" />
                Aggregating chart data...
              </div>
            ) : error ? (
              <p className="py-10 text-center text-sm text-danger">
                {error.message}
              </p>
            ) : !data || data.rows.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted">
                No rows match the selected columns and filters.
              </p>
            ) : (
              <div className="h-96 w-full">
                <ChartView data={data} chartType={chartType} />
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </section>
  );
}

function ChartView({
  data,
  chartType,
}: {
  data: DatasetChartResponse;
  chartType: ChartType;
}) {
  const rows = useMemo(
    () =>
      data.rows.map((row) => ({
        label: row.label ?? "(empty)",
        ...row.values,
      })),
    [data],
  );

  if (chartType === "pie") {
    const series = data.series[0];
    if (!series) {
      return null;
    }
    const pieData = data.rows
      .map((row) => ({
        name: row.label ?? "(empty)",
        value: row.values[series.key] ?? 0,
      }))
      .filter((row) => row.value !== null && row.value !== 0);

    if (pieData.length === 0) {
      return (
        <p className="py-10 text-center text-sm text-muted">
          No non-zero values to show.
        </p>
      );
    }

    return (
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={pieData}
            dataKey="value"
            nameKey="name"
            outerRadius="80%"
            paddingAngle={2}
            stroke="#ffffff"
            strokeWidth={2}
          >
            {pieData.map((entry, index) => (
              <Cell
                key={`${entry.name}-${index}`}
                fill={PIE_COLORS[index % PIE_COLORS.length]}
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: "1px solid #e7e7df",
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  const axisProps = {
    tick: { fontSize: 10, fill: "#74746c" },
    stroke: "#e7e7df",
  } as const;

  const xAxis = (
    <XAxis
      dataKey="label"
      interval={data.rows.length > 14 ? "preserveStartEnd" : 0}
      angle={-30}
      textAnchor="end"
      height={70}
      {...axisProps}
    />
  );

  if (chartType === "line") {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 64 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e7e7df" vertical={false} />
          {xAxis}
          <YAxis width={64} {...axisProps} />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: "1px solid #e7e7df",
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {data.series.map((series, index) => (
            <Line
              key={series.key}
              type="monotone"
              dataKey={series.key}
              name={series.name}
              stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
              strokeWidth={2}
              dot={false}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 64 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e7e7df" vertical={false} />
        {xAxis}
        <YAxis width={64} {...axisProps} />
        <Tooltip
          contentStyle={{
            borderRadius: 12,
            border: "1px solid #e7e7df",
            fontSize: 12,
          }}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {data.series.map((series, index) => (
          <Bar
            key={series.key}
            dataKey={series.key}
            name={series.name}
            fill={SERIES_COLORS[index % SERIES_COLORS.length]}
            radius={[4, 4, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
