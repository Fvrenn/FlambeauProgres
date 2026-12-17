"use client";

import { ErreurPage } from "@/components/ui";

export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <ErreurPage error={error} gabarit="ecran" retry={retry} />;
}
