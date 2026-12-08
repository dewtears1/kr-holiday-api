# 한국 공휴일·영업일 API (x402, Base USDC)

AI 에이전트가 호출할 때마다 Base 네트워크 USDC로 바로 결제하는 유료 API입니다.
결제는 x402 프로토콜로 처리되고, 수익은 `X402_PAY_TO` 주소로 들어옵니다.

## 판매 상품

| 경로 | 가격 | 내용 |
|---|---|---|
| `GET /` | 무료 | 상품 목록, 가격, 받는 주소 (에이전트용 안내) |
| `GET /v1/holidays?year=2027` | $0.01 | 한 해 공휴일 전체 (대체공휴일 포함) |
| `GET /v1/is-business-day?date=2027-02-09` | $0.002 | 영업일 여부, 요일, 공휴일 이름 |
| `GET /v1/add-business-days?date=2027-02-05&days=3` | $0.002 | N영업일 뒤(음수면 앞)의 날짜 |
| `GET /v1/business-days-between?start=...&end=...` | $0.002 | 기간 안의 영업일 수 (양 끝 포함) |

- 지원 연도: 2026, 2027 (우주항공청 월력요항 기준, 2026년 6월 3일 지방선거일 포함)
- 2027년 선거일·임시공휴일은 아직 지정되지 않아 빠져 있습니다. 지정되면 `src/holidays.js`에 한 줄 추가하세요.
- 입력이 잘못된 요청은 결제 전에 400으로 돌려보내므로 에이전트가 돈을 잃지 않습니다.

## 배포 순서

1. **CDP API 키 만들기**: https://portal.cdp.coinbase.com 에서 가입 후 API 키(ID, Secret)를 만듭니다.
   이 키는 결제 검증·정산용일 뿐, 돈이 들어가는 곳은 `X402_PAY_TO`가 정합니다.
2. **테스트넷으로 먼저 실행**: `.env.example`을 참고해 환경변수를 넣고 `X402_ENV=development`로 실행하면 Base Sepolia(테스트 USDC)에서 동작합니다.
3. **서버에 올리기**: Render, Railway, Fly.io 같은 Node 호스팅에 이 폴더를 올리고
   - Build: `npm install`
   - Start: `npm start`
   - 환경변수: `CDP_API_KEY_ID`, `CDP_API_KEY_SECRET`, `X402_PAY_TO`, (`X402_ENV`는 비우면 메인넷)
4. **메인넷 전환**: `X402_ENV`를 지우면 Base 메인넷(`eip155:8453`)에서 실제 USDC를 받습니다.

로컬 실행:

```bash
npm install
npm test          # 공휴일·영업일 계산 테스트
npm start         # http://localhost:8402
```

## 주의

- 개인키 파일(base-test-wallet.txt)은 절대 이 폴더나 저장소에 넣지 마세요. 서버에는 받는 주소만 있으면 됩니다.
- `package.json`의 x402 패키지는 `latest`로 되어 있습니다. 처음 설치한 뒤 `package-lock.json`을 함께 저장해 버전을 고정하세요.
