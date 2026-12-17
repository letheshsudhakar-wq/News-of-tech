import Screen from "./screen";
import { EditionBoundary } from "@/components/EditionBoundary";
import { pageMeta } from "@/lib/server-news";
export const metadata = pageMeta("Topics", "/topics", false);
export default function Page() {
  return (
    <EditionBoundary>
      <Screen />
    </EditionBoundary>
  );
}
