import { StaffPanel } from "@/components/staff-panel";
import { pageUser } from "@/lib/auth";
export const metadata = { title: "Staff panel", robots: { index: false } };
export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  return <StaffPanel user={await pageUser("staff")}>{children}</StaffPanel>;
}
