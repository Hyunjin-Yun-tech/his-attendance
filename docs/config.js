/* Supabase 프로젝트 주소와 공개(anon) 키. 공개 키는 화면에 노출돼도 되는 값이고,
   데이터는 DB의 권한 설정(허용된 이메일만)으로 보호된다. */
window.HIS_CONFIG = {
  url: "https://evwmhfzovzzincfdoeyc.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV2d21oZnpvdnp6aW5jZmRvZXljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyMjIwNTUsImV4cCI6MjExMjc5ODA1NX0.UbyK6h7RlYONdTQh_P7JedMDJ0yXMYjEL45Fa6r8Sfw",
  // 팀 공용 계정 (메일은 실제로 보내지 않는 자리표시 주소). 비밀번호는 여기에 적지 않는다.
  teamEmail: "his-team@example.com"
};
