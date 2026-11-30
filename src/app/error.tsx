"use client";

import { ErreurPage } from "@/components/ui";

export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <ErreurPage className="bg-dashboard h-screen" error={error} retry={retry} />
  );
}
