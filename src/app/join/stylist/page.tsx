import { JoinScreen } from "../join-screen";

/** the freelance stylist application */
export default function JoinStylistPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return <JoinScreen kind="stylist" searchParams={searchParams} />;
}
