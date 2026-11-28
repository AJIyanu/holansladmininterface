import { Skeleton } from "@/components/ui/skeleton";

export function CrmPageSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">{label}</span>
      <div
        aria-hidden="true"
        className="space-y-4 [&_*]:motion-reduce:animate-none"
      >
        <Skeleton className="h-9 w-56 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    </div>
  );
}
