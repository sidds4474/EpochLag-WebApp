import type { Metadata } from "next";
import TryDetails from "../../../views/Try/TryDetails";

export const metadata: Metadata = {
  title: "Finishing touches — Try Epoch Lag Free",
  description:
    "Add a title, date, location, people, and a cover image to finish your story.",
};

export default function Page() {
  return <TryDetails />;
}
