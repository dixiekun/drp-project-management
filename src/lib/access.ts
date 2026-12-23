import { db } from "@/db";
import { clients, projects, tasks } from "@/db/schema";
import { auth } from "@clerk/nextjs/server";
import { and, eq, inArray } from "drizzle-orm";

export async function requireUserId() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

export function ownedClient(id: string, userId: string) {
  return and(eq(clients.id, id), eq(clients.createdBy, userId));
}

export function ownedProject(id: string, userId: string) {
  return and(eq(projects.id, id), eq(projects.createdBy, userId));
}

export function inOwnedProjects(userId: string) {
  return inArray(
    tasks.projectId,
    db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.createdBy, userId))
  );
}

export function ownedTask(id: string, userId: string) {
  return and(eq(tasks.id, id), inOwnedProjects(userId));
}

export async function assertClientAccess(id: string, userId: string) {
  const client = await db.query.clients.findFirst({
    where: ownedClient(id, userId),
    columns: { id: true },
  });
  if (!client) throw new Error("Client not found");
}

export async function assertProjectAccess(id: string, userId: string) {
  const project = await db.query.projects.findFirst({
    where: ownedProject(id, userId),
    columns: { id: true },
  });
  if (!project) throw new Error("Project not found");
}
