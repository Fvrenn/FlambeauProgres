"use client";

import React from "react";
import {
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  Pagination,
  SortDescriptor,
} from "@heroui/react";

import { Icon } from "@/lib/icons";
import { filtrerParTexte, trierParColonne } from "@/lib/tableau";
import { CLASSES_PAGINATION, Input } from "@/components/ui";

export type Column = {
  key: string;
  label: string;
  sortable?: boolean;
};

type AdminDataTableProps<T> = {
  columns: Column[];
  data: T[];
  renderCell: (item: T, columnKey: React.Key) => React.ReactNode;
  searchPlaceholder?: string;
  rowsPerPage?: number;
  onRowAction?: (key: React.Key) => void;
};

const CLASSES_TABLEAU_ADMIN = {
  wrapper: [
    "rounded-[22px]",
    "bg-dashboard-panel",
    "shadow-none",
    "border-none",
    "p-0",
    "min-h-[222px]",
  ],
  th: [
    "bg-transparent",
    "text-[11px]",
    "font-semibold",
    "uppercase",
    "tracking-wider",
    "text-foreground/40",
    "py-4",
    "px-6",
    "first:rounded-tl-[22px]",
    "last:rounded-tr-[22px]",
  ],
  td: [
    "py-4",
    "px-6",
    "text-sm",
    "border-b",
    "border-dashboard-border/60",
    "group-last:border-b-0",
  ],
  tr: ["group", "transition-colors", "hover:bg-dashboard-tab"],
};

export default function AdminDataTable<T extends { id: string | number }>({
  columns,
  data,
  renderCell,
  searchPlaceholder = "Rechercher...",
  rowsPerPage = 10,
  onRowAction,
}: AdminDataTableProps<T>) {
  const [filterValue, setFilterValue] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [sortDescriptor, setSortDescriptor] = React.useState<SortDescriptor>({
    column: "id",
    direction: "ascending",
  });

  const filteredItems = filtrerParTexte(data, filterValue);
  const pages = Math.ceil(filteredItems.length / rowsPerPage);
  const sortedItems = trierParColonne(
    filteredItems.slice((page - 1) * rowsPerPage, page * rowsPerPage),
    sortDescriptor.column,
    sortDescriptor.direction,
  );

  const handleSearchChange = (value: string) => {
    setFilterValue(value);

    if (value) {
      setPage(1);
    }
  };

  const handleClear = () => {
    setFilterValue("");
    setPage(1);
  };

  return (
    <Table
      aria-label="Admin Data Table"
      bottomContent={
        <div className="py-2 px-2 flex justify-between items-center">
          <Pagination
            isCompact
            showControls
            classNames={CLASSES_PAGINATION}
            page={page}
            total={pages}
            onChange={setPage}
          />
          <div className="hidden sm:flex w-[30%] justify-end gap-2">
            <span className="text-default-400 text-small">
              Total {data.length} items
            </span>
          </div>
        </div>
      }
      bottomContentPlacement="outside"
      classNames={{
        ...CLASSES_TABLEAU_ADMIN,
        tr: [...CLASSES_TABLEAU_ADMIN.tr, onRowAction ? "cursor-pointer" : ""],
      }}
      sortDescriptor={sortDescriptor}
      topContent={
        <div className="flex flex-col gap-4">
          <div className="flex justify-between gap-3 items-end">
            <Input
              isClearable
              className="w-full sm:max-w-[44%]"
              placeholder={searchPlaceholder}
              startContent={<Icon icon="solar:magnifer-linear" />}
              value={filterValue}
              onClear={handleClear}
              onValueChange={handleSearchChange}
            />
          </div>
        </div>
      }
      topContentPlacement="outside"
      onRowAction={onRowAction}
      onSortChange={setSortDescriptor}
    >
      <TableHeader columns={columns}>
        {(column) => (
          <TableColumn
            key={column.key}
            align={column.key === "actions" ? "center" : "start"}
            allowsSorting={column.sortable}
          >
            {column.label}
          </TableColumn>
        )}
      </TableHeader>
      <TableBody emptyContent={"Aucune donnée trouvée"} items={sortedItems}>
        {(item) => (
          <TableRow key={item.id}>
            {(columnKey) => (
              <TableCell>{renderCell(item, columnKey)}</TableCell>
            )}
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
