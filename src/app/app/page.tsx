import type { Metadata } from "next";
import { Workbench } from "@/components/workbench";

export const metadata: Metadata = {
  title: "DriftGuard — Operations Console",
  description:
    "Connect a webhook pipeline, inspect contract drift, verify declarative repairs, and approve replay delivery.",
};

export default function Page() {
  return <Workbench />;
}
