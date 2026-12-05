# Time – Puppeteer

Chuẩn bị Node.js 22+ và Puppeteer. Cài dependency từ thư mục gốc của repository.

```powershell
npm install --no-save --package-lock=false puppeteer
cd automation/23130339_TonBichTram_TestScripts/Puppeteer
```

| Chức năng | Script | Dữ liệu kiểm thử |
| --- | --- | --- |
| Attendance | [TimeAttend.js](TimeAttend.js) | Nhân viên và bản ghi chấm công riêng |
| My Timesheets | [TimeMy.js](TimeMy.js) | Kỳ tuần có thể sửa, Project và Activity |
| Employee Timesheets | [TimeEmp.js](TimeEmp.js) | Nhân viên có bảng giờ và trạng thái phù hợp |

Kiểm tra `fixtures.json` và thay các giá trị bằng fixture do nhóm sở hữu. Đối chiếu dữ liệu đầu vào ngay trong script trước khi chạy. Dùng `node TimeAttend.js` cho Attendance sau khi xác nhận bản ghi test. Với Timesheets, `ONLY` chọn case theo hậu tố ID, ví dụ `Reset_01`.

```powershell
$env:ONLY = 'Reset_01'
node TimeMy.js
node TimeEmp.js
Remove-Item Env:ONLY
```

Lưu JSON, log và ảnh theo Run ID. Runner nhóm hiện ghi Time là Skipped. [Kết quả thực thi](../../../evidence/executions/README.md).
