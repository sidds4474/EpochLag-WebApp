import type { Metadata } from "next";
import TryCapture from "../../views/Try/TryCapture";

export const metadata: Metadata = {
  title: "Try Epoch Lag Free — Create your first story",
  description:
    "Record, write, or add photos to bring your first story to life — no account needed.",
};

export default function Page() {
  return <TryCapture />;
}
