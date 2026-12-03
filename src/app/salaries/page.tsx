import type { Metadata } from "next";
import { SalarySurvey } from "./SalarySurvey";

/* The MakersForge salary survey (Andre 2026-12-03). Public and indexed: Andre OKd it 3 Dec 2026. */
export const metadata: Metadata = {
  title: "Mobile games salaries · MakersForge",
  description: "What engineers, designers, artists and UA and growth people in mobile games across Europe ask for, by seniority. A live survey from the candidates we represent.",
  alternates: { canonical: "/salaries" },
};

export default function SalariesPage() {
  return <SalarySurvey />;
}
