import { redirect } from "next/navigation";

export default function Home() {
  redirect("/queues/fraud_review");
}
