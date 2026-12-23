"use server";

import { db } from "@/db";
import { documents, projects, type NewProject } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { assertClientAccess, ownedProject, requireUserId } from "@/lib/access";
import { deleteDocumentFiles } from "@/lib/document-files";

export async function createProject(
  data: Omit<NewProject, "id" | "createdBy" | "createdAt" | "updatedAt">
) {
  const userId = await requireUserId();

  await assertClientAccess(data.clientId, userId);

  const newProject = await db
    .insert(projects)
    .values({
      ...data,
      createdBy: userId,
    })
    .returning();

  revalidatePath("/projects");
  revalidatePath(`/clients/${data.clientId}`);
  return newProject[0];
}

export async function getProjects() {
  const userId = await requireUserId();

  return await db.query.projects.findMany({
    where: eq(projects.createdBy, userId),
    with: {
      client: true,
    },
    orderBy: (projects, { desc }) => [desc(projects.createdAt)],
  });
}

export async function getProjectById(id: string) {
  const userId = await requireUserId();

  return await db.query.projects.findFirst({
    where: ownedProject(id, userId),
    with: {
      client: true,
    },
  });
}

export async function getProjectsByClientId(clientId: string) {
  const userId = await requireUserId();

  return await db.query.projects.findMany({
    where: and(
      eq(projects.clientId, clientId),
      eq(projects.createdBy, userId)
    ),
    orderBy: (projects, { desc }) => [desc(projects.createdAt)],
  });
}

export async function updateProject(id: string, data: Partial<NewProject>) {
  const userId = await requireUserId();

  if (data.clientId) await assertClientAccess(data.clientId, userId);

  const updated = await db
    .update(projects)
    .set({ ...data, id, createdBy: userId, updatedAt: new Date() })
    .where(ownedProject(id, userId))
    .returning();

  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);
  if (data.clientId) {
    revalidatePath(`/clients/${data.clientId}`);
  }
  return updated[0];
}

export async function deleteProject(id: string) {
  const userId = await requireUserId();

  const project = await getProjectById(id);
  if (!project) throw new Error("Project not found");

  const projectDocuments = await db.query.documents.findMany({
    where: eq(documents.projectId, id),
    columns: { url: true, uploadedBy: true },
  });
  await deleteDocumentFiles(projectDocuments);

  await db.delete(projects).where(ownedProject(id, userId));

  revalidatePath("/projects");
  revalidatePath(`/clients/${project.clientId}`);
}
