# Quy trình đóng góp

## Tài liệu và script

- Cập nhật trực tiếp các Google Sheets chung cho Function Analysis, Test Scenarios, Test Cases, tiến độ và Defect List. Xem [group01.txt](group01.txt).
- Giữ Case ID theo mẫu `Module_Action_XX`, ví dụ `PIM_EMP_Create_01`. Lưu Actual Result và Status theo lượt chạy. Chèn ảnh minh chứng vào ô phù hợp trong mẫu.
- Lưu script trong `automation/<MaSV_HoTen_TestScripts>/<CôngCụ>/`, kèm bước cài đặt, chạy, chuẩn bị và dọn fixture. Lưu report theo Run ID.

## Git

Mỗi thành viên tự commit, push nhánh cá nhân và mở ít nhất một Pull Request. Ví dụ đồng bộ nhánh `nhut` trước khi sửa.

```powershell
git fetch origin
git switch nhut
git pull --ff-only origin nhut
git merge origin/dev
```

Mở PR vào `dev` để nhóm trưởng review. Đối chiếu Case ID, dependency, fixture, cleanup, report và hướng dẫn chạy trước khi merge. `main` là nhánh bàn giao.

## Bàn giao ASM10

File `Group01_ASM10.docx` trỏ tới [thư mục nộp chung](https://drive.google.com/drive/folders/1PmJMrOsDuj7qvcgaWWcDx2R3iCrDWS6U). Kiểm tra quyền truy cập của giảng viên với các link trong [group01.txt](group01.txt). Lưu gói nộp cá nhân, dependency đã cài và thông tin đăng nhập ngoài Git.
