# Điều phối ASM10

## Kiểm thử và tích hợp

| Phạm vi | Tác giả | Đầu vào để chốt |
| --- | --- | --- |
| PIM | Nhựt | Chọn minh chứng demo và xác nhận tiêu chí đánh giá cho 3 quy tắc ngày đã ghi trong Defect List. |
| Leave | Thành | Xác nhận bộ 75 case, fixture và cleanup, bổ sung minh chứng các defect Leave. |
| Time | Trâm | Chốt 3 lệnh chạy, dependency, fixture riêng và báo cáo theo Case ID. |
| Admin | Linh | Đối chiếu test case Job/User từ workbook Drive, kiểm tra fixture, xử lý Blocked và xác nhận cleanup trước khi chạy nhóm. |
| Recruitment | Thắng | Chuẩn bị môi trường Katalon, fixture và 3 suite. Xác nhận 3 Error, 1 Skipped của báo cáo cá nhân và bàn giao JSON/JUnit theo ID. |

Kiểm tra phạm vi bằng `npm run check`. Dùng đúng phiên bản script đã chốt, ghi commit, Run ID, thời gian và dữ liệu thiết lập của lần chạy. Tách Failed do assertion khỏi Blocked do môi trường hoặc fixture. Retest ghi Run ID riêng và liên kết về kết quả gốc.

Mỗi tác giả cập nhật phần của mình trên Google Sheets, thêm ảnh vào cột Evidence và mở PR từ nhánh riêng khi có sửa đổi. Nhóm trưởng kiểm tra output các runner, phối hợp chạy nhóm và liên kết kết quả chung. Mỗi thành viên chuẩn bị demo một script và giải thích một defect đã xác nhận.

Bảng chung có 365 test case, gồm 75 PIM, 75 Recruitment, 66 Time, 75 Leave và 74 Admin. Những ô Input, Actual và Evidence còn trống cần tác giả xác nhận theo workbook và báo cáo gốc.

## Kết quả kiểm thử

Lượt PIM ngày 04/12 trên OrangeHRM Demo chạy 75 case trong 17 phút 34 giây. Lượt đầu có 74 Pass (98,67%) và 1 Fail (1,33%), không có Skipped. `PIM_EMP_Sort_01` bắt đầu chiều giảm dần ở trang thứ ba, bỏ qua fixture ở trang trước. [PR #32](https://github.com/VoxNut/OrangeHRM-Testing/pull/32) đưa mỗi chiều về trang đầu. Retest case này Pass, nên kết quả mới nhất theo Case ID là 75/75 Pass. Lượt đầu và retest đều xác nhận đã dọn hồ sơ test.

- [PIM ngày 04/12 – HTML, JSON, log và screenshot](https://drive.google.com/file/d/1QG2NH7fpP8Y__doM72BW139_4ke1LXOz/view)
- [Kết quả PIM theo Case ID](https://docs.google.com/spreadsheets/d/1EoeV0Pma09HqQg4znGyLsuH_vyKQ3CM0qMKJEVVxadQ/edit#gid=104012)
- [Báo cáo và minh chứng lịch sử ASM8](https://drive.google.com/file/d/1KL3GN2c2tePTv-SP_q-r0EDa4B3PwoLh/view)

Bản lịch sử ASM8 ngày 13/11 gồm các lần chạy và retest đã gộp theo Case ID. Inventory có 256 case, gồm 150 Pass, 0 Fail, 106 Skipped. Tỷ lệ Pass trong 150 case đã thực thi là 100%, tỷ lệ đã thực thi trên inventory là 58,59%. Tổng thời gian các lượt nguồn là 1 giờ 28 phút 45,682 giây.

Lượt đầu Leave có 72/75 Pass. Ba case cấu hình loại phép gặp timeout khi script điều hướng trong lúc ứng dụng tự chuyển trang sau Save. Retest cả ba đều Pass sau khi đổi sang chờ URL ổn định. PIM từng gặp lỗi đối chiếu gợi ý tên và sắp xếp ở ASM8, hai case Pass sau khi sửa điều kiện chờ và đối chiếu.

Các kết quả cá nhân dưới đây thuộc các lượt khác nhau. Full Suite ASM10 đang chờ lượt chạy mới của cả nhóm.

| Phạm vi | Báo cáo nguồn | Điểm cần rà soát |
| --- | --- | --- |
| Recruitment | README Katalon ghi 71 Passed, 3 Error và 1 Skipped | Cần báo cáo chính thức của ba suite cho cùng phiên bản đã chốt. |
| Admin Job/User | Initial Job 4 Passed, 2 Failed, 10 Blocked, 9 Skipped. Initial User 10 Passed, 6 Blocked, 9 Skipped | Timeout đăng nhập và thiếu fixture theo case. Retest Job báo cleanup chưa hoàn tất. |
| Time Attendance | `test_execution_report.json` ghi 21 Passed và 4 Failed | Xác nhận lỗi assertion với ảnh và log, khớp đúng 25 ID. |
| Time My Timesheets | Một JSON ghi 1 Passed và 20 Failed, JSON khác ghi 1 Failed và 20 Blocked trên cùng 21 ID | Có lỗi phiên trình duyệt và lỗi bước đọc thông tin; cần chọn đúng lượt và xác nhận nguyên nhân trước khi gộp. |
| Time Employee Timesheets | `employee_timesheets_execution_report.json` ghi 20 Passed | Xác nhận fixture và ánh xạ ảnh tới case trước khi nhập runner nhóm. |

## Đối chiếu defect

Bảng ghi 50 mục, mỗi người 10. Có 5 mục chờ làm rõ yêu cầu. Các mục khác gồm 35 New và 10 Confirmed theo trạng thái tác giả. Tổng defect hợp lệ chờ đối chiếu ảnh, tái hiện và trùng nguyên nhân.

Ba tiêu chí nghiệp vụ đề xuất cho PIM là Date of Birth ≤ ngày kiểm thử, License Expiry Date ≥ Date of Birth và Joined Date ≥ Date of Birth. Nếu vi phạm, kỳ vọng Save báo lỗi và giữ dữ liệu đã lưu. Các hành vi đã quan sát có ảnh và log trong [Group01_Defects](https://docs.google.com/spreadsheets/d/1xRFrdtFKcLQT26syQnYhBbfWEGG9LjVtM1unTna5i9w/edit#gid=779530907). Tài liệu OrangeHRM mô tả [Personal Details](https://help.orangehrm.com/hc/en-us/articles/41367734125977-How-to-access-the-Employee-Management) và cách sử dụng [Joined Date](https://help.orangehrm.com/hc/en-us/articles/5183067544345-How-to-view-employee-profile-information). Ba mục giữ `Needs clarification` trong khi chờ xác nhận áp dụng các tiêu chí này cho Demo 5.9.

Mức độ do người báo cáo ghi gồm 1 Critical, 12 High, 25 Medium và 12 Low. Phân loại theo chức năng và nhóm lỗi nằm trong tab Rà soát ASM10 của Google Sheets. Mục timeout runner đang được xem như sự cố thực thi và cần có tiêu chí hiệu năng cùng bằng chứng độc lập để đánh giá lại.

| Hành vi quan sát | Ảnh hưởng | Hướng xử lý đề xuất |
| --- | --- | --- |
| PIM lưu mã nhân viên trùng | Kết quả tra cứu theo mã thiếu tính duy nhất | Áp dụng cùng quy tắc duy nhất ở tạo và cập nhật. Thêm kiểm tra hồi quy tra cứu. |
| PIM lưu từ tab cũ ghi đè thay đổi | Mất dữ liệu vừa lưu ở tab khác | Kiểm tra phiên bản bản ghi khi lưu và yêu cầu tải lại nếu có xung đột. |
| PIM chỉ lưu một phần thông tin công việc và hợp đồng | Dữ liệu sau mở lại không khớp một lần Save | Xác thực toàn bộ trước lưu và xác định cách xử lý nếu một phần thất bại. |
| Leave cộng dồn entitlement vượt giới hạn ở form Edit | Không thể sửa lại bản ghi theo cùng quy tắc | Kiểm tra tổng sau cộng dồn bằng cùng giới hạn mà form Edit áp dụng. |
| Recruitment và Leave có tình huống Reset ngày khôi phục giá trị cũ | Người dùng có thể lọc theo ngày đã xóa | Đồng bộ trạng thái nhập của bộ chọn ngày khi Reset và kiểm tra trên hai màn hình. |

Đối chiếu thêm khả năng trùng giữa Recruitment và Leave cho hai hành vi xử lý giờ. Quy tắc nghiệp vụ chưa xác nhận và sự cố môi trường là rủi ro đối với việc chốt số defect và tỷ lệ thực thi.
