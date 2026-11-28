"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { PaginationLink } from "@/features/account/access/shared/pagination-link";

interface ResourcePaginationProps {
  count: number;
  page: number;
  pageSize: number;
}

export default function ResourcePagination({
  count,
  page,
  pageSize,
}: ResourcePaginationProps) {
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
    <div className="flex items-center justify-between rounded-lg border bg-background px-4 py-3">
      <p className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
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
