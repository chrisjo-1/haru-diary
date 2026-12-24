import { auth } from "@/auth";

/** 관리자 이메일(ADMIN_EMAILS, 쉼표로 구분)로 로그인했는지 확인한다. */
export async function isAdmin() {
  const s = await auth();
  const email = s?.user?.email?.toLowerCase();
  const list = (process.env.ADMIN_EMAILS ?? "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
  return !!email && list.includes(email);
}
