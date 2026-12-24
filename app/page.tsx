import { redirect } from "next/navigation";
import { currentUserId, signOut } from "@/auth";
import DiaryApp from "@/components/DiaryApp";
import Extras from "@/components/Extras";
import { isAdmin } from "@/lib/admin";

export default async function Home() {
  if (!(await currentUserId())) redirect("/login");
  async function logout() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }
  return (
    <>
      <DiaryApp recordEnabled={!!process.env.OPENAI_API_KEY} logout={logout} admin={await isAdmin()} />
      <Extras />
    </>
  );
}
