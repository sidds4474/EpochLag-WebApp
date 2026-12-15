import type { Metadata } from "next";
import TryPreview from "../../../views/Try/TryPreview";

export const metadata: Metadata = {
  title: "Preview — Try Epoch Lag Free",
  description: "Preview your story and save it in the app or download as PDF.",
};

export default function Page() {
  return <TryPreview />;
}
