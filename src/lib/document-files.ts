import { deleteFromR2, R2_PUBLIC_URL } from "@/lib/r2";
import type { Document } from "@/db/schema";

export async function deleteDocumentFiles(
  docs: Pick<Document, "url" | "uploadedBy">[]
) {
  await Promise.all(
    docs.map(async ({ url, uploadedBy }) => {
      // The URL comes from the browser, so only delete keys in the uploader's own folder.
      const ownPrefix = `${R2_PUBLIC_URL}/${uploadedBy}/`;
      if (!url.startsWith(ownPrefix)) return;
      await deleteFromR2(url.slice(R2_PUBLIC_URL.length + 1));
    })
  );
}
