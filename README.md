# 하루 일기장

하루 한 편, 나만 보는 일기장. Next.js 15 + Neon + Auth.js, PWA.
배포: https://haru-diary-omega.vercel.app

## 기능
- 일기 · 편지 · 질문 형식, 사진, 말로 쓰기, 영어·일본어 번역(일본어 독음)
- 캘린더, 검색, 잠금, 쓰는 시간 알림, 공지 팝업·푸시
- 워드·엑셀·텍스트 내보내기, 복원용 백업
- 주식 보유 현황 탭
- 이메일 가입, 비밀번호 찾기·변경, 회원 탈퇴, 오프라인 임시 보관

## 개발
```
npm install
cp .env.example .env.local   # 값 채우기
npm run dev
```
DB 구조는 `db/schema.sql`. 설치 아이콘은 빌드 전에 `scripts/make-icons.mjs`가 만든다.

## 배포
`main` 브랜치에 올리면 Vercel이 자동으로 배포한다 (프로젝트 haru-diary).
