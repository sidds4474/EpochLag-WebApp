import type { Metadata } from "next";
import AboutPage from "../../views/HomePageV2/AboutPage";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "The story behind Epoch Lag: our mission, our solution and the small team building it.",
};

export default function Page() {
  return <AboutPage />;
}
