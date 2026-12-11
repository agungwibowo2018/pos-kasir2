import { Kasir } from "@/components/kasir";
import { Frame } from "@/components/frame";

export const dynamic = "force-dynamic";

export const metadata = { title: "Kasir" };

export default function KasirPage() {
  return (
    <Frame>
      <Kasir />
    </Frame>
  );
}
