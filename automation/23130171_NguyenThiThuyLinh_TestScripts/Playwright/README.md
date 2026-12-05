# Admin – Playwright

Ba module gồm `ADM_STRUCT`, `ADM_JOB` và `ADM_USER`. Chạy trong `automation/23130171_NguyenThiThuyLinh_TestScripts/Playwright/` với Node.js 22+. Chuẩn bị dữ liệu riêng theo [kế hoạch Admin](../../../docs/automation/adm-checklist.md). Cấp `ADM_USERNAME` và `ADM_PASSWORD` qua môi trường khi dùng tài khoản riêng.

```powershell
npm ci
npx playwright install chromium
npm run struct
npm run job
npm run user
```

`npm run admin:initial` chạy cả ba module và ghi report theo lượt. Dùng `-- --module ADM_JOB` để chọn module. Dùng `npm run admin:retest` khi đã kiểm tra điều kiện của lần chạy lại.

Đối chiếu `summary.json` với `results.json`, log, ảnh và kết quả cleanup. Ghi lý do cho mỗi case Skipped hoặc Blocked. [Báo cáo Admin trên dev](../../../evidence/executions/23130171/).
