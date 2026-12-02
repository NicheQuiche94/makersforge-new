"use client";

import { useParams } from "next/navigation";
import { PlanWorkspace } from "../../Workspace";

export default function RolePage() {
  const { id } = useParams<{ id: string }>();
  return <PlanWorkspace view={id} />;
}
