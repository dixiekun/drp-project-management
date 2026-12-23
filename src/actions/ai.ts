"use server";

import { GoogleGenAI } from "@google/genai";
import { db } from "@/db";
import { ownedProject, requireUserId } from "@/lib/access";
import { getDocumentsWithContentByProjectId } from "./documents";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function askAI(projectId: string, question: string) {
  const userId = await requireUserId();

  // Get project details
  const project = await db.query.projects.findFirst({
    where: ownedProject(projectId, userId),
    with: {
      client: true,
    },
  });

  if (!project) throw new Error("Project not found");

  // Get project documents with content (only when needed for AI)
  const projectDocs = await getDocumentsWithContentByProjectId(projectId);

  // Build context from project and documents
  const context = `
Project Context:
- Name: ${project.name}
- Client: ${project.client.name}
- Description: ${project.description || "No description"}
- Status: ${project.status}
- Priority: ${project.priority}

${projectDocs.length > 0 ? `
Project Documents:
${projectDocs.map((doc: { id: string; name: string; content: string | null }, i: number) => `
Document ${i + 1}: ${doc.name}
${doc.content ? `Content: ${doc.content.substring(0, 1000)}...` : "Content not available"}
`).join("\n")}
` : "No documents uploaded for this project yet."}
`;

  // Generate response
  const prompt = `You are a helpful project management assistant. Based on the following project context, answer the user's question.

${context}

User Question: ${question}

Please provide a clear, concise, and helpful answer based on the project context provided.`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
  });

  const answer = response.text;

  return { answer, projectName: project.name };
}
