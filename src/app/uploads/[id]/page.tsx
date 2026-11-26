import { AppShell } from "@/components/app-shell";
import { UploadViewer } from "@/components/upload-viewer";

export const instant = false;

export default async function UploadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell active="dataset">
      <UploadViewer uploadId={id} />
    </AppShell>
  );
}
