"use server";

import { db } from "@/db";
import { users } from "@/db/schema";
import { auth, currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";

export async function syncCurrentUser() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  // Check if user exists in database
  const existingUser = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });

  if (existingUser) {
    return existingUser;
  }

  // Get user details from Clerk
  const clerkUser = await currentUser();
  if (!clerkUser) throw new Error("User not found");

  const anyUser = await db.query.users.findFirst({ columns: { id: true } });

  // Create user in database
  const newUser = await db.insert(users).values({
    id: userId,
    email: clerkUser.emailAddresses[0]?.emailAddress || "",
    name: `${clerkUser.firstName || ""} ${clerkUser.lastName || ""}`.trim() || clerkUser.username || "User",
    avatarUrl: clerkUser.imageUrl,
    role: anyUser ? "member" : "owner",
  }).returning();

  return newUser[0];
}
