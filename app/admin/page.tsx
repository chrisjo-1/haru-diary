import { redirect } from "next/navigation";
import AdminPanel from "@/components/AdminPanel";
import { isAdmin } from "@/lib/admin";

export const metadata = { title: "하루 일기장 관리자" };

export default async function AdminPage() {
  if (!(await isAdmin())) redirect("/");
  return <AdminPanel />;
}
