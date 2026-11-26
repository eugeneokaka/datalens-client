"use client";

import { Loader2, X } from "lucide-react";
import { useMemo } from "react";
import useSWR from "swr";

import { Button } from "@/components/ui/button";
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
import type { DatasetUniqueResponse } from "@/lib/types";

interface UniqueValuesPanelProps {
  url: string;
  columnName: string;
  requestedAt: number;
  onClose: () => void;
}

export function UniqueValuesPanel({
  url,
  columnName,
  requestedAt,
  onClose,
}: UniqueValuesPanelProps) {
  const key = useMemo(
    () => `${url}${url.includes("?") ? "&" : "?"}_refresh=${requestedAt}`,
    [url, requestedAt],
  );
  const { data, error, isLoading } = useSWR<DatasetUniqueResponse>(
    key,
    fetcher,
  );

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>Unique values · {columnName}</CardTitle>
          <CardDescription>
            {isLoading
              ? "Counting distinct values..."
              : data
                ? `${data.distinctCount} unique value${data.distinctCount === 1 ? "" : "s"} from the rows matching the filters above${data.truncated ? `, showing top ${data.returned}` : ""}`
                : "Distinct values and their row counts"}
          </CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X className="h-3.5 w-3.5" />
          Close
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="flex items-center gap-2 px-5 pb-5 text-sm text-forest">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading unique values...
          </div>
        ) : error ? (
          <p className="px-5 pb-5 text-sm text-danger">{error.message}</p>
        ) : !data || data.values.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-muted">
            No values match the current filters.
          </p>
        ) : (
          <div className="max-h-[40vh] overflow-auto border-t border-line">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-surface backdrop-blur">
                <TableRow className="hover:bg-transparent">
                  <TableHead>Value</TableHead>
                  <TableHead className="text-right">Rows</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.values.map((item, index) => (
                  <TableRow key={`${item.value ?? "empty"}-${index}`}>
                    <TableCell>
                      {item.value === null ? (
                        <span className="text-muted/70">(empty)</span>
                      ) : (
                        <span
                          className="block max-w-[28rem] truncate"
                          title={item.value}
                        >
                          {item.value}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {new Intl.NumberFormat().format(item.count)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
