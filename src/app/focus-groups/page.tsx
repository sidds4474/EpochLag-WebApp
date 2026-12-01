import type { Metadata } from "next";
import FocusGroupsPage from "../../views/HomePageV2/FocusGroupsPage";

export const metadata: Metadata = {
  title: "Focus Groups",
  description:
    "Join an Epoch Lag focus group, share your thoughts and receive a $15 Amazon gift card.",
};

export default function Page() {
  return <FocusGroupsPage />;
}
