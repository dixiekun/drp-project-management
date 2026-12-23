"use server";

import { db } from "@/db";
import { clients, projects, tasks } from "@/db/schema";
import { inOwnedProjects, requireUserId } from "@/lib/access";
import { and, count, desc, eq, gte, lte, sql } from "drizzle-orm";
import { addDays, startOfDay } from "date-fns";

export async function getDashboardData() {
  const userId = await requireUserId();
  const today = startOfDay(new Date());

  const activeProjects = and(
    eq(projects.createdBy, userId),
    eq(projects.status, "active")
  );

  const [[clientStats], [projectStats], [dueStats], [taskStats], recentTasks] =
    await Promise.all([
      db
        .select({ active: count() })
        .from(clients)
        .where(and(eq(clients.createdBy, userId), eq(clients.status, "active"))),
      db.select({ active: count() }).from(projects).where(activeProjects),
      db
        .select({ dueSoon: count() })
        .from(projects)
        .where(
          and(
            activeProjects,
            gte(projects.endDate, today),
            lte(projects.endDate, addDays(today, 7))
          )
        ),
      db
        .select({
          inProgress: sql<number>`coalesce(sum(${tasks.status} = 'in_progress'), 0)`,
          blocked: sql<number>`coalesce(sum(${tasks.status} = 'blocked'), 0)`,
          minutesTracked: sql<number>`coalesce(sum(${tasks.timeTracked}), 0)`,
          minutesEstimated: sql<number>`coalesce(sum(${tasks.timeEstimate}), 0)`,
        })
        .from(tasks)
        .where(inOwnedProjects(userId)),
      db.query.tasks.findMany({
        where: inOwnedProjects(userId),
        with: { project: { columns: { id: true, name: true } } },
        orderBy: [desc(tasks.updatedAt)],
        limit: 5,
      }),
    ]);

  return {
    activeClients: clientStats.active,
    activeProjects: projectStats.active,
    projectsDueSoon: dueStats.dueSoon,
    ...taskStats,
    recentTasks,
  };
}
