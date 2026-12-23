"use server";

import { db } from "@/db";
import { clients, documents, projects, type NewClient } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { syncCurrentUser } from "./users";
import { assertClientAccess, ownedClient, requireUserId } from "@/lib/access";
import { deleteDocumentFiles } from "@/lib/document-files";

export async function createClient(data: Omit<NewClient, "id" | "createdBy" | "createdAt" | "updatedAt">) {
  const userId = await requireUserId();

  // Ensure user exists in database
  await syncCurrentUser();

  const newClient = await db.insert(clients).values({
    ...data,
    createdBy: userId,
  }).returning();

  revalidatePath("/clients");
  return newClient[0];
}

export async function getClients() {
  const userId = await requireUserId();

  return await db.query.clients.findMany({
    where: eq(clients.createdBy, userId),
    orderBy: (clients, { desc }) => [desc(clients.createdAt)],
  });
}

export async function getClientById(id: string) {
  const userId = await requireUserId();

  return await db.query.clients.findFirst({
    where: ownedClient(id, userId),
  });
}

export async function updateClient(id: string, data: Partial<NewClient>) {
  const userId = await requireUserId();

  const updated = await db
    .update(clients)
    .set({ ...data, id, createdBy: userId, updatedAt: new Date() })
    .where(ownedClient(id, userId))
    .returning();

  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  return updated[0];
}

export async function deleteClient(id: string) {
  const userId = await requireUserId();

  await assertClientAccess(id, userId);

  const clientDocuments = await db
    .select({ url: documents.url, uploadedBy: documents.uploadedBy })
    .from(documents)
    .innerJoin(projects, eq(documents.projectId, projects.id))
    .where(eq(projects.clientId, id));
  await deleteDocumentFiles(clientDocuments);

  await db.delete(clients).where(ownedClient(id, userId));
  revalidatePath("/clients");
}
