"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import type { RequestedItem } from "./types";

type PickerItem = Pick<RequestedItem, "id" | "name"> &
  Partial<Pick<RequestedItem, "code" | "client_name" | "description">>;

export function TrackedItemPicker({
  dialogContent,
  value,
  items,
  onSelect,
}: {
  dialogContent: HTMLDivElement | null;
  value: string;
  items: PickerItem[];
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selected = items.find((item) => item.id === value);
  const query = search.trim().toLowerCase();
  const filtered = items.filter((item) =>
    [item.name, item.code, item.description]
      .join(" ")
      .toLowerCase()
      .includes(query),
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-auto w-full justify-start whitespace-normal text-left"
          aria-label="Select tracked item"
        >
          {selected
            ? [selected.name, selected.code].filter(Boolean).join(" · ")
            : "Search and select item"}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        portalContainer={dialogContent}
        collisionBoundary={dialogContent}
        collisionPadding={8}
        className="flex max-h-[var(--radix-popover-content-available-height)] w-[min(28rem,85vw)] max-w-[var(--radix-popover-content-available-width)] flex-col p-2"
        align="start"
      >
        <Input
          className="shrink-0"
          aria-label="Search tracked items"
          placeholder="Search by name, code or description"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <div className="mt-2 max-h-64 min-h-0 overflow-y-auto overscroll-contain">
          {filtered.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant={item.id === value ? "secondary" : "ghost"}
              className="h-auto w-full justify-start whitespace-normal text-left"
              onClick={() => {
                onSelect(item.id);
                setOpen(false);
                setSearch("");
              }}
            >
              {[item.name, item.client_name, item.code]
                .filter(Boolean)
                .join(" · ")}
            </Button>
          ))}
          {!filtered.length && (
            <p className="p-2 text-sm text-muted-foreground">
              No matching items.
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
