# Time – Puppeteer

Bản script mới trên `dev` ở [Puppeteer](../Puppeteer/timesheets_checklist_automation_guide.md).

Chuẩn bị Node.js 22+ và Puppeteer. Cài dependency từ thư mục gốc của repository.

```powershell
npm install --no-save --package-lock=false puppeteer
cd automation/23130339_TonBichTram_TestScripts/KatalonRecorder
```

| Chức năng | Script | Dữ liệu kiểm thử |
| --- | --- | --- |
| Attendance | [TimeAttend.js](TimeAttend.js) | Nhân viên và bản ghi chấm công riêng |
| My Timesheets | [TimeMy.js](TimeMy.js) | Kỳ tuần có thể sửa, Project và Activity |
| Employee Timesheets | [TimeEmp.js](TimeEmp.js) | Nhân viên có bảng giờ và trạng thái phù hợp |

Đối chiếu dữ liệu đầu vào ngay trong script trước khi chạy. Sau khi xác nhận fixture, chạy từng chức năng từ thư mục trên.

```powershell
node TimeAttend.js
node TimeMy.js
node TimeEmp.js
```

Lưu JSON, log và ảnh theo Run ID. Runner nhóm hiện ghi Time là Skipped. [Kết quả thực thi](../../../evidence/executions/README.md).
