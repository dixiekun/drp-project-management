import { currentUser } from "@clerk/nextjs/server";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, FolderKanban, CheckSquare, Clock } from "lucide-react";

export default async function DashboardPage() {
  const user = await currentUser();

  // Imported here because loading the database module at build time needs a live Turso connection.
  const { getDashboardData } = await import("@/actions/dashboard");
  const data = await getDashboardData();

  const stats = [
    {
      title: "Active Clients",
      value: data.activeClients,
      icon: Users,
      description: "Currently active",
    },
    {
      title: "Active Projects",
      value: data.activeProjects,
      icon: FolderKanban,
      description: `${data.projectsDueSoon} due in the next 7 days`,
    },
    {
      title: "Tasks In Progress",
      value: data.inProgress,
      icon: CheckSquare,
      description: `${data.blocked} blocked`,
    },
    {
      title: "Hours Tracked",
      value: `${Math.floor(data.minutesTracked / 60)}h`,
      icon: Clock,
      description: `of ${Math.floor(data.minutesEstimated / 60)}h estimated`,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">
          Welcome back, {user?.firstName || "User"}
        </h1>
        <p className="text-muted-foreground">
          Here&apos;s what&apos;s happening with your projects today.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {stat.title}
              </CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <p className="text-xs text-muted-foreground">
                {stat.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {data.recentTasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No recent activity. Start by creating your first project or client.
            </p>
          ) : (
            <ul className="space-y-3">
              {data.recentTasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-4 text-sm"
                >
                  <Link
                    href={`/projects/${task.project.id}`}
                    className="min-w-0 truncate hover:underline"
                  >
                    <span className="font-medium">{task.title}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      in {task.project.name}
                    </span>
                  </Link>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDistanceToNow(task.updatedAt, { addSuffix: true })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
