# Time – Kế hoạch automation

66 test case gồm 25 Attendance, 21 My Timesheets và 20 Employee Timesheets trong [Google Sheets chung](https://docs.google.com/spreadsheets/d/1EoeV0Pma09HqQg4znGyLsuH_vyKQ3CM0qMKJEVVxadQ/edit).

1. Chuẩn bị tài khoản, nhân viên, bản ghi chấm công và bảng giờ test riêng. Xác nhận múi giờ, kỳ tuần, project và activity.
2. Chạy từng phần bằng Puppeteer, đối chiếu thời lượng, tổng giờ, trạng thái và dữ liệu sau khi mở lại.
3. Ghi Actual Result, trạng thái, ảnh và log theo Case ID. Ghi rõ fixture thiếu hoặc lỗi môi trường, rồi dọn dữ liệu của lượt chạy.

[Hướng dẫn Time](../../automation/23130339_TonBichTram_TestScripts/Puppeteer/timesheets_checklist_automation_guide.md) · [Báo cáo theo thành viên](../../evidence/executions/README.md).
