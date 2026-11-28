"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";

import { PaginationLink } from "@/features/account/access/shared/pagination-link";

interface SecurityPaginationProps {
  count: number;
  page: number;
  pageSize: number;
}

export default function SecurityPagination({
  count,
  page,
  pageSize,
}: SecurityPaginationProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  function pageHref(nextPage: number) {
    const query = new URLSearchParams(searchParams.toString());
    query.set("page", String(nextPage));
    return `${pathname}?${query.toString()}`;
  }

  if (totalPages <= 1) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-background px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">
        Page {page} of {totalPages} · {count} records
      </p>

      <div className="flex gap-2">
        <PaginationLink href={page <= 1 ? undefined : pageHref(page - 1)}>
          <ChevronLeft className="size-4" />
          Previous
        </PaginationLink>

        <PaginationLink
          href={page >= totalPages ? undefined : pageHref(page + 1)}
        >
          Next
          <ChevronRight className="size-4" />
        </PaginationLink>
      </div>
    </div>
  );
}
