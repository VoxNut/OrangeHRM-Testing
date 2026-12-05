# Automation Testing Project - Group 01

Runner ASM8 gọi script gốc trong `automation/MSSV/`, chạy tuần tự trên OrangeHRM online và tạo một report nhóm. Giữ nguyên công cụ của từng thành viên.

## Cài đặt

Trên `main` và `dev`, `npm run check` dừng với `ENOENT` vì script Time ASM7 đã chuyển vào `automation/23130339/Puppeteer/`. Các lệnh qua runner cần inventory hợp lệ. Xem [hướng dẫn chạy riêng](../automation/README.md) nếu chỉ cần chạy một module.

Cần Node.js 22+, Microsoft Edge, mạng Internet. Chạy tại repo root:

```powershell
npm ci
npx cypress install
npm run check
npm test
```

Nếu Cypress báo `bad option: --smoke-test`, xóa biến `ELECTRON_RUN_AS_NODE` trong terminal. Nếu npm chặn postinstall, lệnh `npx cypress install` cài binary riêng.

## Phạm vi chạy

| Thành viên | Script trong inventory | ASM8 |
| --- | ---: | --- |
| 23130226 | 75 case PIM | Chạy 25 EMP, sau đó 50 Personal/Job |
| 22130254 | 75 case Leave | Chạy Cypress (25 CONFIG, 25 SELF, 25 ADMIN), fixture và cleanup riêng |
| 23130171 | 25 ID Admin từ ASM7 | Skipped. Bản Admin mới cần được đối chiếu fixture và cleanup trước khi tích hợp. |
| 23130339 | 6 ID Time từ ASM7 | Skipped. Cần ánh xạ ba script Time và xác nhận fixture, kết quả theo Case ID. |
| 23130299 | 75 case Recruitment | Skipped. Repo đã có profile và preflight. Cần lệnh chạy Katalon và kết quả theo ID. |

Inventory có 256 ID. Admin đã có script Job và User trong thư mục cá nhân, runner còn dùng inventory ASM7.

## Chạy riêng và đọc kết quả

```powershell
npm run test:pim
npm run test:leave
npm run retest:pim   # Search_02 và Sort_01 sau sửa script
```

Mỗi lệnh tạo Run ID mới. `npm test` chọn toàn bộ inventory; `--member=MSSV` chọn một thành viên. Lệnh `--check` chỉ kiểm tra source, số ID và trùng ID, không thao tác website.

`node "Automation Testing Project - Group 01/summarize.mjs" <JSON-luot-nhom> <JSON-retest-1> <JSON-retest-2>` tổng hợp kết quả mới nhất theo Case ID, giữ nguyên từng report gốc và tính riêng số lần thực thi có retest.

- `Test Report - Group 01/<RunID>/index.html`: tổng hợp và chi tiết từng case; JSON ở cùng thư mục.
- `Envidence - Group01/<RunID>/`: log, screenshot, fixture, report gốc và SHA-256 source. Giữ cách viết `Envidence` theo đề.
- Pass: assertion hoàn tất. Fail: assertion lỗi hoặc runner gốc báo Blocked, giữ nguyên trạng thái gốc và lý do. Skipped: chưa thực thi, không tính pass rate.
- Exit code 1 nếu có Fail, Skipped hoặc lỗi hạ tầng/cleanup. Không dùng exit code của script con để tự suy ra toàn bộ case Pass.

PIM_EMP dùng ID fixture cố định, không chạy đồng thời. Personal/Job và Leave tạo dữ liệu riêng. Kiểm tra ledger cleanup trước khi chạy lại; chỉ dọn bản ghi xác nhận thuộc lần chạy. Retest lưu Run ID riêng và so sánh cùng Case ID trước khi kết luận flaky.

## Điều kiện để chạy Full Suite ASM10

Kết nối runner với bản Admin ba module, Time Puppeteer và Recruitment Katalon Studio. Đối chiếu fixture, cleanup và kết quả theo Case ID trước khi ghi báo cáo chung. Xem [hướng dẫn chạy riêng](../automation/README.md) và [tổng kết ASM10](../docs/ASM10.md).

[Báo cáo](../Test%20Report%20-%20Group%2001/README.md) · [Minh chứng](../Envidence%20-%20Group01/README.md)
