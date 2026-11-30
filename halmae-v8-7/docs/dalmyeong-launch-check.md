# 달명의 운명장부 출시 인수인계

2026년 12월 4일 목표 · 24,900원 단건 · 승인부터 365일 열람 · 심층 14편과 2027년 월별 12편

## 판매 스위치를 켜기 전에

1. **판매 잠금.** Netlify 운영 사이트에서 `PAYMENT_LIVE_SALES_ENABLED=false`를 기준으로 확인한다. 이 검수 브랜치는 운영 프로젝트에 배포하지 않는다. 모의 검수용 정적 사이트는 고객 주문과 외부 결제·메일 API에 연결되지 않는다.
2. **고지 확정.** 변경 신고증의 번호와 관할 기관을 원본에서 확인하고 `LIVE_MAIL_ORDER_NUMBER`, `LIVE_MAIL_ORDER_AUTHORITY`에 입력한다. 업무용 전화번호는 `LIVE_SUPPORT_PHONE`, 개인정보 보호책임자는 `LIVE_PRIVACY_OFFICER`에 등록한다. 사업자 정보가 화면과 계약서면에서 일치할 때 `LIVE_MERCHANT_DISCLOSURES_APPROVED=true`를 적용할 수 있다.
3. **정책 확정.** 개인정보 처리업체별 실제 저장 및 접근 국가, 보관 기간, 문의처, 파기, 이전 근거, 이전 거부의 영향을 확정한다. Netlify Functions 지역과 Blobs 저장 위치는 별개다. [Netlify Blobs 문서](https://docs.netlify.com/build/data-and-storage/netlify-blobs/)에서 기본 저장·캐시 구조를 확인할 수 있지만 프로젝트 위치는 운영 자료로 확인한다. [Resend 보안 안내](https://resend.com/security/gdpr)는 미국 보관을, [요금제](https://resend.com/pricing)는 무료 플랜 30일 데이터 보관을 안내한다. 발송 주소·계약서면·이력에 실제 적용되는 범위, 반송 처리, 열람·클릭 추적 OFF 여부를 계정에서 확인한다. 계약 종료 후 DPA의 삭제 기한과 메일 데이터의 평상시 보관 기간을 구별한다. 페이앱의 처리·재위탁 범위는 가맹점 계약과 대조한다.
4. **시행일과 원문 보존.** `LIVE_TERMS_URL`, `LIVE_PRIVACY_URL`, `LIVE_REFUND_URL`에 승인된 HTTPS 원문 URL을 지정한다. 새 `LIVE_POLICY_VERSION`을 정하고 `LIVE_POLICY_ARCHIVE_JSON`에 같은 `version` 및 `terms`, `privacy`, `refund` 각각의 `{url,text}`를 넣는다. 날짜, 내용, 공개 URL과 아카이브가 모두 일치한 뒤에만 `LIVE_POLICY_APPROVED=true`를 적용한다. 구매가 발생한 버전의 원문을 덮어쓰지 않는다.
5. **페이앱 승인.** 승인된 가맹점, 카드 사용 범위, 정산계좌를 확인한다. 운영 사이트 및 도메인 바인딩, `PAYMENT_PROVIDER=payapp`, 결제 및 콜백용 서버 인증정보, 계약서면용 암호화 키, Resend 운영 발신 설정이 정확히 등록됐는지 값이 노출되지 않는 방식으로 확인한다. 가맹점 승인 증빙이 있는 경우에만 `PAYAPP_OPERATION_APPROVED`, `PAYMENT_LIVE_APPROVED`를 처리한다. 실제 결제 테스트와 공개 판매는 별도 승인 항목이다.

## 승인 후 확인할 거래 한 건

- 운영자 승인 후 제한된 조건에서 24,900원 카드 결제를 수행한다. 승인·정산의 금액과 주문번호를 대조하고 결제 복귀 URL만으로 장부가 열리지 않는지, 동일 통지에 한 번만 발급되는지 확인한다.
- 열람 전에 26편 발급, 제14편 미리보기 일치, 정확한 365일 만료 시각, 결제 결과의 계약서면 파일 및 구매 당시 정책 원문을 확인한다. Resend에서 API 접수와 실제 받은편지함 수신을 각각 확인하고, 실패·반송 시 주문번호와 본인 확인을 거쳐 계약서면을 재교부한다.
- 선택 이메일 복구에 동의한 거래는 새 브라우저에서 주문번호와 이메일로 복구한다. 미동의 거래는 계약서면 이메일을 받더라도 이메일 복구는 발송되지 않으며 결제한 브라우저의 열람 정보가 있어야 재열람할 수 있다.
- 취소 후 결제사와 내부 상태, 실제 환불과 26편 접근 종료를 대조한다. 부분 환불이 있으면 잔여 권리와 금액을 대조한다.
- 실제 iPhone Safari 및 인스타그램 앱, PC에서 주소·결제창·복귀·재열람을 확인한다. 충분한 증빙이 모이면 운영자가 최종 승인한다.

## 정책 검토 결과

- 환불 초안은 청약철회 기산점, 디지털 콘텐츠 시험 사용, 제한 고지, 미제공·하자·중복 결제, 분리 가능한 부분과 법정 환급 기한을 다룬다. 운영자가 실제 미리보기와 공급 개시 시점, 서면 교부 흐름을 대조한 뒤 확정한다. [전자상거래법 제17조](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1029561303) · [제18조](https://law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1021872753)
- 계약내용 서면은 공급 시점까지 교부하는 것이 기준이다. 승인 후 이메일 접수·수신과 결제 결과 화면의 즉시 서면 조회를 함께 확인한다. [전자상거래법 제13조](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1022341929)
- 개인정보처리방침에 남은 운영 확인값은 확정 전까지 검토본으로 유지한다. 공급업체 DPA와 실제 운영 설정을 맞춰 보고 국내 이전 근거를 정한다. [개인정보 보호법 제28조의8](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1029331957)

판매 중 장애가 생기면 우선 신규 주문 스위치를 끄고, 기존 주문의 승인·환불 기록과 열람·복구 상태를 보존하여 담당자와 대조한다.
