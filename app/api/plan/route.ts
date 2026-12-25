import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { planTasks } from "@/lib/agents/plan-agent";

const BodySchema = z.object({ prompt: z.string().trim().min(1).max(1000) });

export async function POST(req: NextRequest) {
  const body = BodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json(
      { error: "Write between 1 and 1000 characters." },
      { status: 400 }
    );
  }

  try {
    const result = await planTasks(body.data.prompt);
    if (result.tasks.length === 0) {
      return NextResponse.json({ error: "No tasks found. Describe at least one task." }, { status: 422 });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("API Route Error:", error);
    return NextResponse.json(
      { error: "Could not understand the tasks. Try again." },
      { status: 502 }
    );
  }
}
