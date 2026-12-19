import { JoinScreen } from "../join-screen";

/** the salon application, at its own URL so the link that says salon opens the salon form */
export default function JoinSalonPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return <JoinScreen kind="salon" searchParams={searchParams} />;
}
