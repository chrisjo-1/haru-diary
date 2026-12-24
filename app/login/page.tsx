import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import LoginForm from "@/components/LoginForm";

export default async function LoginPage() {
  if (await auth()) redirect("/");
  const kakao = !!process.env.AUTH_KAKAO_ID;
  return (
    <main className="login">
      <span className="eyebrow">하루 한 편, 나만 보는</span>
      <h1>하루 일기장</h1>
      <p className="muted">로그인하면 휴대폰과 컴퓨터 어디서나 같은 일기장을 엽니다.</p>
      <LoginForm />
      <a className="link" href="/forgot" style={{ textAlign: "center" }}>비밀번호를 잊으셨나요?</a>
      {kakao && (
        <form
          action={async () => {
            "use server";
            await signIn("kakao", { redirectTo: "/" });
          }}
        >
          <button className="kakao" type="submit">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3.5c-5.2 0-9.5 3.3-9.5 7.4 0 2.6 1.8 4.9 4.4 6.2l-.9 3.4c-.1.3.3.6.6.4l4-2.7c.5.1.9.1 1.4.1 5.2 0 9.5-3.3 9.5-7.4S17.2 3.5 12 3.5z" /></svg>
            카카오로 시작하기
          </button>
        </form>
      )}
      <a className="link" href="/preview" style={{ textAlign: "center", marginTop: 8 }}>로그인 없이 둘러보기</a>
    </main>
  );
}
