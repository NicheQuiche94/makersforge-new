"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useWorkspace } from "@/lib/plan/model";

/* Sends you to the right place: studio first, then your latest role (or a new one).
   Accounts come next; for now the workspace lives in this browser. */
function Go() {
  const { ws, ready, addRole } = useWorkspace();
  const router = useRouter();
  const q = useSearchParams();
  useEffect(() => {
    if (!ready) return;
    if (!ws.companyDone) {
      router.replace("/plan/studio");
      return;
    }
    const last = ws.roles.at(-1);
    router.replace(`/plan/role/${q.get("new") || !last ? addRole() : last.id}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  return null;
}

export default function Start() {
  return (
    <Suspense>
      <Go />
    </Suspense>
  );
}
