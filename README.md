# Group01 – OrangeHRM Testing

Dự án cuối kỳ Software Testing của Group01. Nhóm phân tích 15 chức năng, thiết kế test case, chạy automation và ghi nhận defect trên [OrangeHRM Demo](https://opensource-demo.orangehrmlive.com/).

## Thành viên và cách chạy riêng

| Thành viên | MSSV | GitHub | Phạm vi | Công cụ và hướng dẫn |
| --- | --- | --- | --- | --- |
| Võ Minh Nhựt (nhóm trưởng) | 23130226 | VoxNut | Employee List & Add Employee, Personal Details, Job Details | [Playwright](automation/23130226/Playwright/README.md) |
| Nguyễn Văn Thắng | 23130299 | Background69 | Vacancies, Candidates, Candidate Workflow | [Katalon Studio](automation/23130299/KatalonStudio/README.md) |
| Tôn Bích Trâm | 23130339 | Bichtram-287 | Attendance, My Timesheets, Employee Timesheets | [Puppeteer](automation/23130339/Puppeteer/timesheets_checklist_automation_guide.md) |
| Cao Tiến Thành | 22130254 | tienthanhtct | Leave Types & Entitlements, Apply & My Leave, Leave List | [Cypress](automation/22130254/cypress/README.md) |
| Nguyễn Thị Thủy Linh | 23130171 | linh-1279 | Organization Structure, Job Titles, User Management | [Playwright](automation/23130171/Playwright/README.md) |

## Cấu trúc repository

```text
OrangeHRM-Testing/
├── README.md
├── group01.txt                            # Link bàn giao và danh sách thành viên
├── .gitignore
├── package.json
├── package-lock.json
├── Automation Testing Project - Group 01/ # Runner nhóm và danh sách case
├── automation/                           # Script cá nhân theo MSSV và công cụ
│   ├── 23130226/Playwright/                 # PIM
│   ├── 23130299/KatalonStudio/              # Recruitment
│   ├── 23130339/Puppeteer/                 # Time
│   ├── 22130254/cypress/                    # Leave
│   └── 23130171/Playwright/                 # Admin
├── test-data/                             # Quy ước và dữ liệu test
├── docs/                                  # Kế hoạch, test case, slide và tài liệu dự án
├── evidence/executions/                   # Minh chứng theo thành viên
├── Test Report - Group 01/                # HTML và JSON của runner nhóm
└── Envidence - Group01/                   # Screenshot, log và kết quả gốc
```

## Cài đặt và chạy suite nhóm

Trên `main` và `dev`, `npm run check` hiện dừng với `ENOENT` vì runner còn trỏ vào thư mục Time cũ. Dùng hướng dẫn chạy riêng khi cần kiểm tra một thành viên. Với runner nhóm, tiếp tục tới các lệnh test sau khi kiểm tra inventory thành công.

Runner nhóm cần Node.js 22+, Microsoft Edge, Cypress binary và kết nối tới OrangeHRM Demo. Chuẩn bị dữ liệu test theo hướng dẫn của từng module. Lưu thông tin đăng nhập riêng ngoài Git.

```powershell
git clone https://github.com/VoxNut/OrangeHRM-Testing.git
cd OrangeHRM-Testing
git switch main
npm ci
npx cypress install
npm run check
npm run test:pim
npm run test:leave
npm test
```

Runner được cấu hình chạy PIM và Leave. Admin, Time và Recruitment hiện mang trạng thái Skipped trong inventory nhóm. [Cấu hình và phạm vi runner](Automation%20Testing%20Project%20-%20Group%2001/README.md).

## Báo cáo và minh chứng

- Mở `index.html` hoặc `results.json` theo Run ID để xem tổng số case, trạng thái, thời gian và lỗi. [Test Report - Group 01](Test%20Report%20-%20Group%2001/README.md).
- Tìm ảnh, log và kết quả gốc theo cùng Run ID. [Minh chứng runner](Envidence%20-%20Group01/README.md) · [Minh chứng theo thành viên](evidence/executions/README.md).
- Xem tài liệu chung, report hiện có và Defect Analysis. [Liên kết bàn giao](group01.txt) · [Tổng kết ASM10](docs/ASM10.md).
- Mỗi thành viên commit, push và mở PR từ nhánh cá nhân. `dev` dùng để tích hợp, `main` dùng để bàn giao. [Quy trình đóng góp](CONTRIBUTING.md).
