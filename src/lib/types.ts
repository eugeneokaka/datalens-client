export type UploadStatus =
  | "pending"
  | "queued"
  | "processing"
  | "ready"
  | "failed";

export interface UploadView {
  id: string;
  filename: string;
  status: UploadStatus;
  error: string | null;
  rowCount: number | null;
  sheetCount: number | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface DatasetColumnView {
  ordinal: number;
  name: string;
  slug: string;
  inferredType: "text" | "number" | "date" | "boolean";
}

export interface DatasetView {
  id: string;
  sheetIndex: number;
  sheetName: string;
  rowCount: number;
  columns: DatasetColumnView[];
}

export interface UploadDetail extends UploadView {
  datasets: DatasetView[];
}

export type CellValue = string | number | boolean | null;

export interface DatasetRowView {
  rowIndex: number;
  data: Record<string, CellValue>;
}

export interface DatasetRowsResponse {
  dataset: {
    id: string;
    uploadId: string;
    sheetIndex: number;
    sheetName: string;
    rowCount: number;
  };
  columns: DatasetColumnView[];
  rows: DatasetRowView[];
  total: number;
  limit: number;
  offset: number;
}

export interface ColumnStats {
  slug: string;
  name: string;
  inferredType: "text" | "number" | "date" | "boolean";
  nonNull: number;
  nulls: number;
  unique: number;
  min: number | string | null;
  max: number | string | null;
  avg: number | null;
  sum: number | null;
  mode: number | string | null;
}

export interface DatasetStats {
  dataset: {
    id: string;
    uploadId: string;
    sheetIndex: number;
    sheetName: string;
    rowCount: number;
  };
  rowCount: number;
  columnCount: number;
  columns: ColumnStats[];
  numericColumns: ColumnStats[];
}

export type ChartAggregate = "sum" | "avg" | "min" | "max" | "count";
export type ChartType = "bar" | "line" | "pie";

export interface DatasetChartResponse {
  x: { slug: string; name: string; inferredType: string };
  series: { key: string; name: string }[];
  aggregate: ChartAggregate;
  rows: { label: string | null; values: Record<string, number | null> }[];
  groupCount: number;
  truncated: boolean;
}

export interface DatasetUniqueResponse {
  column: { slug: string; name: string; inferredType: string };
  values: { value: string | null; count: number }[];
  distinctCount: number;
  returned: number;
  truncated: boolean;
}

export interface CreateUploadResponse {
  id: string;
  key: string;
  url: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresAt: string;
  maxBytes: number;
}
