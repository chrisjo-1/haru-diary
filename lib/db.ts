import { neon } from "@neondatabase/serverless";

// 요청 때마다 가볍게 만든다. HTTP 방식이라 연결 풀이 필요 없다.
export const db = () => neon(process.env.DATABASE_URL!);
