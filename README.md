# Group01 – OrangeHRM Testing

Dự án môn Software Testing trên [OrangeHRM Demo](https://opensource-demo.orangehrmlive.com/).

| Thành viên | MSSV | Phạm vi | Công cụ |
| --- | --- | --- | --- |
| Võ Minh Nhựt (nhóm trưởng) | 23130226 | Employee List, Personal Details, Job Details | [Playwright](automation/23130226/Playwright/README.md) |
| Nguyễn Văn Thắng | 23130299 | Vacancies, Candidates, Candidate Workflow | [Katalon Studio](automation/23130299/KatalonStudio/README.md) |
| Tôn Bích Trâm | 23130339 | Attendance, My Timesheets, Employee Timesheets | [Puppeteer](automation/23130339/KatalonRecorder/timesheets_checklist_automation_guide.md) |
| Cao Tiến Thành | 22130254 | Leave Types & Entitlements, Apply & My Leave, Leave List | [Cypress](automation/22130254/cypress/README.md) |
| Nguyễn Thị Thủy Linh | 23130171 | Organization Structure, Job Titles, User Management | [Playwright](automation/23130171/Playwright/README.md) |

## Cài đặt và chạy

Cần Node.js 22+, Microsoft Edge và kết nối Internet. Chạy tại thư mục gốc.

```powershell
npm ci
npx cypress install
npm run check
npm run test:pim
npm run test:leave
npm test
```

`npm test` chạy PIM và Leave qua runner, ghi các nhóm còn lại là Skipped. Xem hướng dẫn từng công cụ ở bảng trên và [cấu hình runner](Automation%20Testing%20Project%20-%20Group%2001/README.md) trước khi chạy.

## Thư mục và kết quả

- `automation/<MSSV>/` chứa script của từng thành viên, `test-data/` chứa dữ liệu test.
- `Test Report - Group 01/<RunID>/` chứa report HTML/JSON, `Envidence - Group01/<RunID>/` chứa ảnh, log và kết quả gốc.
- [Tài liệu bàn giao](group01.txt) · [Điều phối ASM10](docs/ASM10.md) · [Quy trình đóng góp](CONTRIBUTING.md).
