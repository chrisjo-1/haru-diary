import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Kakao from "next-auth/providers/kakao";
import { db } from "@/lib/db";
import { normEmail, verifyPassword } from "@/lib/password";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      id: "email",
      credentials: { email: {}, password: {} },
      async authorize(c) {
        const email = normEmail(c?.email);
        const password = typeof c?.password === "string" ? c.password : "";
        if (!email || !password) return null;
        const rows = await db()`select id, pw_hash from users where email = ${email}`;
        if (!rows.length || !(await verifyPassword(password, rows[0].pw_hash as string))) return null;
        return { id: rows[0].id as string, email };
      },
    }),
    ...(process.env.AUTH_KAKAO_ID ? [Kakao] : []),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  trustHost: true,
  callbacks: {
    jwt({ token, account, user }) {
      if (account?.provider === "email" && user?.id) token.uid = `email:${user.id}`;
      else if (account) token.uid = `${account.provider}:${account.providerAccountId}`;
      return token;
    },
    session({ session, token }) {
      if (token.uid) session.user.id = token.uid as string;
      return session;
    },
  },
});

/** 로그인한 사람의 id. 로그인하지 않았으면 null. */
export async function currentUserId() {
  const s = await auth();
  return s?.user?.id ?? null;
}
